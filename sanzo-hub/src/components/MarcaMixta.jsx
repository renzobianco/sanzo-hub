/** En un pedido con cosas de Pets y de Grabados: avisa que es uno solo y que se ve en las dos marcas. */
export default function MarcaMixta({ rubros }) {
  if (!rubros.pets || !rubros.grabados) return null
  return (
    <div>
      <span className="marca-mixta" title="Es un solo paquete: lo que marques acá queda marcado también en la otra marca">
        Lleva cosas de Pets y de Grabados
      </span>
    </div>
  )
}
