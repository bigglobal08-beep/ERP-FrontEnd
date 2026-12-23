/** Tarjeta de un indicador: etiqueta, número y un dato secundario. La usan el panel de la empresa y el portal. */
export default function StatTile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="border-base-300 bg-base-100 rounded-box min-w-0 border p-3">
      <dt className="text-base-content/70 text-xs">{label}</dt>
      <dd className="mt-1">
        <span className="block text-xl font-semibold break-words">{value}</span>
        {detail && <span className="text-base-content/70 block text-xs">{detail}</span>}
      </dd>
    </div>
  );
}
