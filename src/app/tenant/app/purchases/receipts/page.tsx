import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";

// Pendiente: Las recepciones de compra (con su orden) llegan en la siguiente entrega de la fase 2.
export default function Page() {
  return (
    <>
      <PageTitle title="Recepciones" />
      <StateMessage message="Las recepciones de compra (con su orden) llegan en la siguiente entrega de la fase 2." />
    </>
  );
}
