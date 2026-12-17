"use client";

import { useState, useTransition } from "react";
import { dateCourte } from "@/lib/objectifs";
import { libelleTrimestre } from "@/lib/route12";
import { cocherJalon } from "./actions";

export interface JalonAffiche {
  id: string;
  trimestre: string;
  date: string;
  libelle: string;
  numero: number;
  atteint: boolean;
  /** coché par le CRM d'après un indicateur */
  auto: boolean;
  manuel: boolean;
  depasse: boolean;
}

export function Frise({ jalons, trimestres, courant }: { jalons: JalonAffiche[]; trimestres: string[]; courant: string }) {
  const [, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <div>
      {erreur && <p className="mb-2 rounded-xl border border-red px-3 py-2 text-xs text-red">{erreur}</p>}
      <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-5">
        {trimestres.map((t) => {
          const liste = jalons.filter((j) => j.trimestre === t).sort((a, b) => a.date.localeCompare(b.date));
          return (
            <div key={t} className={`rounded-2xl border bg-card p-3 ${t === courant ? "border-gold" : "border-line"}`}>
              <div className="text-xs font-bold text-ink">
                {libelleTrimestre(t)}
                {t === courant && <span className="ml-1.5 text-[10px] font-normal text-gold-light">en cours</span>}
              </div>
              <div className="mt-2 flex flex-col gap-2">
                {liste.map((j) => {
                  const bord = j.atteint ? "border-green" : j.depasse ? "border-red" : "border-line";
                  return (
                    <div key={j.id} className={`rounded-xl border p-2 text-xs ${bord}`}>
                      <div className="flex items-start gap-2">
                        {j.manuel ? (
                          <input
                            type="checkbox"
                            checked={j.atteint}
                            aria-label={`Jalon atteint : ${j.libelle}`}
                            onChange={(e) =>
                              demarrer(async () => {
                                const r = await cocherJalon(j.id, e.target.checked);
                                setErreur(r.ok ? null : r.error);
                              })
                            }
                            className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[var(--color-gold)]"
                          />
                        ) : (
                          <span className={`mt-1 inline-block h-2.5 w-2.5 flex-shrink-0 rounded-full ${j.atteint ? "bg-green" : j.depasse ? "bg-red" : "bg-line"}`} />
                        )}
                        <div>
                          <div className={`font-bold ${j.atteint ? "text-green" : "text-ink"}`}>{j.libelle}</div>
                          <div className="text-[11px] text-muted">
                            {dateCourte(j.date)} · objectif n°{j.numero}
                            {j.atteint && j.auto ? " · coché par le CRM" : ""}
                            {j.manuel ? " · à cocher à la main" : j.auto ? "" : " · suivi par le CRM"}
                            {j.depasse && !j.atteint ? " · dépassé" : ""}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {liste.length === 0 && <div className="text-[11px] text-muted">Aucun jalon.</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
