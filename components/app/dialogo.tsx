"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

export function Dialogo({ abierto, titulo, descripcion, onCerrar, children, className = "" }: { abierto: boolean; titulo: string; descripcion?: string; onCerrar: () => void; children: ReactNode; className?: string }) {
  const referencia = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const descripcionId = useId();

  useEffect(() => {
    const dialogo = referencia.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  return <dialog ref={referencia} className={`dialogo ${className}`} aria-labelledby={tituloId} aria-describedby={descripcion ? descripcionId : undefined} onCancel={(evento) => { evento.preventDefault(); onCerrar(); }} onClose={onCerrar}>
    <header><div><h2 id={tituloId}>{titulo}</h2>{descripcion && <p id={descripcionId}>{descripcion}</p>}</div><button className="boton icono" type="button" aria-label="Cerrar diálogo" onClick={onCerrar}><X /></button></header>
    {children}
  </dialog>;
}
