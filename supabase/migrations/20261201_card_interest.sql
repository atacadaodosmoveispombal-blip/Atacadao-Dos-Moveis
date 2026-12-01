-- O preço cadastrado é à vista; cartão acrescenta 10% por unidade, em qualquer parcelamento.
-- Frete e condições de pedido mínimo continuam baseados no preço à vista.
create or replace function public.create_customer_order(
  checkout_token uuid,
  checkout_items jsonb,
  customer_data jsonb,
  delivery_data jsonb,
  requested_payment text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_customer uuid := auth.uid(); settings public.online_sales_settings; existing_order public.orders; created_order public.orders;
  item jsonb; product_row public.products; variant_row public.product_variants; quantity integer;
  unit_price numeric(12,2); cash_price numeric(12,2); regular_price numeric(12,2); base_sale_price numeric(12,2); line_total numeric(12,2);
  subtotal_value numeric(12,2) := 0; cash_subtotal numeric(12,2) := 0; discount_value numeric(12,2) := 0; shipping_value numeric(12,2) := 0;
  resolved_items jsonb := '[]'::jsonb; delivery_method_value public.checkout_delivery_method; payment_method_value public.checkout_payment_method;
  product_image text; category_name text; address_value jsonb; all_free_shipping boolean := true;
begin
  if checkout_token is null then raise exception 'Identificador do checkout ausente.'; end if;
  if jsonb_typeof(checkout_items) <> 'array' or jsonb_array_length(checkout_items) < 1 or jsonb_array_length(checkout_items) > 50 then raise exception 'A sacola precisa ter entre 1 e 50 itens.'; end if;
  select * into settings from public.online_sales_settings where id = true;
  if settings is null or not settings.online_sales_enabled then raise exception 'A venda online está temporariamente indisponível.'; end if;
  if current_customer is null and not settings.guest_checkout_enabled then raise exception 'Entre ou crie uma conta para continuar.'; end if;
  select * into existing_order from public.orders where client_order_token = checkout_token;
  if found then
    if existing_order.customer_id is distinct from current_customer then raise exception 'Checkout já utilizado.'; end if;
    return jsonb_build_object('id',existing_order.id,'order_number',existing_order.order_number,'status',existing_order.status,'total',existing_order.total);
  end if;
  begin payment_method_value := requested_payment::public.checkout_payment_method; exception when invalid_text_representation then raise exception 'Forma de pagamento inválida.'; end;
  if payment_method_value = 'pix' and not settings.pix_enabled then raise exception 'PIX indisponível no momento.'; end if;
  if payment_method_value = 'card' and not settings.card_enabled then raise exception 'Cartão indisponível no momento.'; end if;
  begin delivery_method_value := (delivery_data ->> 'method')::public.checkout_delivery_method; exception when invalid_text_representation then raise exception 'Forma de entrega inválida.'; end;
  if delivery_method_value = 'pickup' and not settings.pickup_enabled then raise exception 'Retirada indisponível no momento.'; end if;
  if delivery_method_value = 'delivery' and not settings.delivery_enabled then raise exception 'Entrega indisponível no momento.'; end if;
  if delivery_method_value = 'delivery' then
    if coalesce(delivery_data->>'postal_code','') !~ '^\d{8}$' or nullif(trim(delivery_data->>'street'),'') is null or nullif(trim(delivery_data->>'number'),'') is null or nullif(trim(delivery_data->>'neighborhood'),'') is null or nullif(trim(delivery_data->>'city'),'') is null or char_length(coalesce(delivery_data->>'state','')) <> 2 then raise exception 'Preencha o endereço de entrega corretamente.'; end if;
    address_value := delivery_data - 'method' - 'save_address' - 'address_id';
  end if;
  if nullif(trim(customer_data->>'name'),'') is null or nullif(trim(customer_data->>'email'),'') is null or nullif(trim(customer_data->>'phone'),'') is null then raise exception 'Nome, e-mail e telefone são obrigatórios.'; end if;

  for item in select * from jsonb_array_elements(checkout_items) loop
    product_row := null; variant_row := null; product_image := null; category_name := null;
    begin
      quantity := greatest(1,(item->>'quantity')::integer);
      select * into product_row from public.products where id=(item->>'product_id')::uuid and active and deleted_at is null for update;
    exception when invalid_text_representation then raise exception 'Produto inválido na sacola.'; end;
    if product_row.id is null then raise exception 'Um produto da sacola não está mais disponível.'; end if;
    if product_row.variants_enabled then
      if nullif(item->>'variant_id','') is null then raise exception 'Escolha uma variação para %.', product_row.name; end if;
      begin select * into variant_row from public.product_variants where id=(item->>'variant_id')::uuid and product_id=product_row.id and active for update;
      exception when invalid_text_representation then raise exception 'Variação inválida na sacola.'; end;
      if variant_row.id is null then raise exception 'A variação escolhida para % não está mais disponível.', product_row.name; end if;
      if quantity > public.available_variant_stock(variant_row.id) then raise exception 'Estoque insuficiente para % — %.', product_row.name, variant_row.name; end if;
    elsif quantity > public.available_product_stock(product_row.id) then raise exception 'Estoque insuficiente para %.', product_row.name; end if;

    regular_price := product_row.price;
    select least(product_row.price,coalesce(product_row.promotional_price,product_row.price),coalesce(min(case when promotion.promotion_type='percentage' then greatest(0,product_row.price*(1-promotion.discount_value/100)) when promotion.promotion_type='fixed' then greatest(0,product_row.price-promotion.discount_value) else coalesce(product_row.promotional_price,product_row.price) end),product_row.price))
      into base_sale_price from public.promotions promotion left join public.promotion_products linked on linked.promotion_id=promotion.id and linked.product_id=product_row.id
      where promotion.active and (promotion.start_at is null or promotion.start_at<=now()) and (promotion.end_at is null or promotion.end_at>now()) and (linked.product_id is not null or (promotion.auto_include_category and promotion.category_id=product_row.category_id));
    base_sale_price := coalesce(base_sale_price, product_row.promotional_price, product_row.price);
    if variant_row.id is not null then
      regular_price := coalesce(variant_row.price, product_row.price + variant_row.price_adjustment);
      unit_price := coalesce(variant_row.price, base_sale_price + variant_row.price_adjustment);
    else unit_price := base_sale_price; end if;
    cash_price := unit_price;
    cash_subtotal := cash_subtotal + round(cash_price * quantity, 2);
    if payment_method_value = 'card' then
      unit_price := round(cash_price * 1.10, 2);
      regular_price := greatest(regular_price, unit_price);
    end if;
    select c.name into category_name from public.categories c where c.id=product_row.category_id;
    if variant_row.id is not null then select vi.image_url into product_image from public.variant_images vi where vi.variant_id=variant_row.id order by vi.is_cover desc,vi.sort_order limit 1; end if;
    if product_image is null then select pi.image_url into product_image from public.product_images pi where pi.product_id=product_row.id order by pi.is_cover desc,pi.sort_order limit 1; end if;
    line_total := round(unit_price*quantity,2); subtotal_value := subtotal_value+line_total; discount_value := discount_value+round((regular_price-unit_price)*quantity,2);
    all_free_shipping := all_free_shipping and coalesce(product_row.free_city_shipping,false);
    resolved_items := resolved_items || jsonb_build_array(jsonb_build_object(
      'product_id',product_row.id,'variant_id',variant_row.id,'name',product_row.name,'slug',product_row.slug,
      'sku',coalesce(variant_row.sku,product_row.sku),'variant_name',variant_row.name,'variant_sku',variant_row.sku,
      'image',product_image,'category',category_name,'quantity',quantity,'regular_price',regular_price,'unit_price',unit_price,'line_total',line_total,
      'free_shipping',coalesce(product_row.free_city_shipping,false),'snapshot',jsonb_build_object('cash_unit_price',cash_price,'variation_type',product_row.variation_type,'variant_id',variant_row.id,'variant_name',variant_row.name,'color',coalesce(variant_row.color_name,product_row.color),'color_hex',variant_row.color_hex,'secondary_color_hex',variant_row.secondary_color_hex,'material',product_row.material,'warranty',product_row.warranty)
    ));
  end loop;
  if cash_subtotal < settings.minimum_order_amount then raise exception 'O pedido mínimo é de R$ %.',settings.minimum_order_amount; end if;
  if delivery_method_value='delivery' then
    select case when (rule->>'free_shipping_min')::numeric>0 and cash_subtotal>=(rule->>'free_shipping_min')::numeric then 0 when all_free_shipping and coalesce((rule->>'allow_product_free_shipping')::boolean,false) then 0 else coalesce((rule->>'flat_rate')::numeric,0) end into shipping_value
    from jsonb_array_elements(settings.shipping_rules) rule where coalesce((rule->>'active')::boolean,true) and exists(select 1 from jsonb_array_elements_text(coalesce(rule->'cep_prefixes','[]'::jsonb)) prefix where replace(delivery_data->>'postal_code','-','') like prefix||'%') limit 1;
    shipping_value := coalesce(shipping_value,0);
  end if;
  insert into public.orders(client_order_token,customer_id,customer_name,customer_email,customer_phone,customer_cpf,delivery_method,delivery_address,payment_method,payment_status,status,subtotal,discount_total,shipping_total,total,payment_provider)
  values(checkout_token,current_customer,trim(customer_data->>'name'),lower(trim(customer_data->>'email')),trim(customer_data->>'phone'),nullif(trim(customer_data->>'cpf'),''),delivery_method_value,address_value,payment_method_value,'pending','awaiting_payment',subtotal_value+discount_value,discount_value,shipping_value,subtotal_value+shipping_value,settings.gateway_provider) returning * into created_order;
  insert into public.order_items(order_id,product_id,variant_id,product_name,product_slug,product_sku,variant_name,variant_sku,product_image_url,category_name,quantity,regular_unit_price,unit_price,discount_total,line_total,free_shipping,product_snapshot)
  select created_order.id,(entry->>'product_id')::uuid,nullif(entry->>'variant_id','')::uuid,entry->>'name',entry->>'slug',entry->>'sku',entry->>'variant_name',entry->>'variant_sku',entry->>'image',entry->>'category',(entry->>'quantity')::integer,(entry->>'regular_price')::numeric,(entry->>'unit_price')::numeric,((entry->>'regular_price')::numeric-(entry->>'unit_price')::numeric)*(entry->>'quantity')::integer,(entry->>'line_total')::numeric,(entry->>'free_shipping')::boolean,entry->'snapshot' from jsonb_array_elements(resolved_items) entry;
  insert into public.stock_reservations(order_id,product_id,variant_id,quantity,expires_at)
  select created_order.id,(entry->>'product_id')::uuid,nullif(entry->>'variant_id','')::uuid,(entry->>'quantity')::integer,now()+make_interval(mins=>settings.reservation_minutes) from jsonb_array_elements(resolved_items) entry;
  insert into public.order_events(order_id,event_key,event_type,title,description,source,actor_id) values(created_order.id,'order-created','created','Pedido recebido','Pedido criado com os valores e a variação validados pela loja.','customer',current_customer);
  return jsonb_build_object('id',created_order.id,'order_number',created_order.order_number,'status',created_order.status,'total',created_order.total,'payment_status',created_order.payment_status);
end;
$$;

revoke all on function public.create_customer_order(uuid,jsonb,jsonb,jsonb,text) from public;
grant execute on function public.create_customer_order(uuid,jsonb,jsonb,jsonb,text) to anon, authenticated;
