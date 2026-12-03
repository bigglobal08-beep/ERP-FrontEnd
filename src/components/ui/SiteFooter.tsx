// Columnas del Figma. Todavía no hay páginas para estos enlaces: se muestran como texto
const columns = [
  { title: "Sobre nosotros", items: ["Nuestra empresa", "Empleos"] },
  { title: "Servicios", items: ["Alojamiento", "Soporte", "Clientes", "Nuestros planes"] },
  { title: "Soporte", items: ["Contacto", "Soporte", "Legal"] },
];

// Pie del sitio que va debajo del login de empresa
export default function SiteFooter() {
  return (
    <footer className="bg-base-100 text-base-content px-6 py-10 min-[800px]:px-10 xl:px-16">
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 min-[800px]:grid-cols-[1.3fr_repeat(3,1fr)]">
        <p className="col-span-2 text-center text-lg font-semibold min-[800px]:col-span-1 min-[800px]:text-left min-[800px]:text-xl">
          Gama Consumibles Especiales
        </p>
        {columns.map((column) => (
          <div key={column.title}>
            <p className="mb-3 text-sm font-semibold">{column.title}</p>
            <ul className="space-y-1.5 text-sm text-base-content/70">
              {column.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
