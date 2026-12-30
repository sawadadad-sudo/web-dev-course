export default function Price({product,quantity=1}){
  const {price,regularPrice}=product;
  return <span className="price-pair">
    {regularPrice>price&&<del aria-label="Обычная цена">{regularPrice*quantity} ₽</del>}
    <strong>{price*quantity} ₽</strong>
  </span>;
}
