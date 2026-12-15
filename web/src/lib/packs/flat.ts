// Flat-rate trades (plumbing, electrical, HVAC, pools…) price by the job, not
// by measured material. A flat-rate pack is a list of common jobs: each has a
// labor price and, when it needs one, a parts price. The owner types how many
// of each, plus any extra hours.
import { lines, type Material, type Pack, type Words } from "./types.ts";

/** labor 0 means the job is parts only (like refrigerant by the pound). */
type Job = Words & { id: string; labor: number; parts?: Words & { cents: number } };

export function flatRatePack(spec: Words & {
  id: string;
  trade: string;
  prefix: string;
  hourly: number;
  serviceCall: number;
  jobs: Job[];
}): Pack {
  const { id, trade, prefix, jobs } = spec;
  const materials: Record<string, Material> = {
    [`${prefix}_service_call`]: { es: "Visita de servicio", en: "Service call", kind: "labor", cents: spec.serviceCall },
    [`${prefix}_hour`]: { es: "Mano de obra (por hora)", en: "Labor (per hour)", kind: "labor", cents: spec.hourly },
  };
  for (const job of jobs) {
    if (job.labor > 0) materials[`${prefix}_${job.id}`] = { es: job.es, en: job.en, kind: "labor", cents: job.labor };
    if (job.parts) materials[`${prefix}_${job.id}_parts`] = { ...job.parts, kind: "material" };
  }
  return {
    id, trade, es: spec.es, en: spec.en,
    materials,
    settings: {},
    fields: [
      ...jobs.map((j) => ({ id: j.id, type: "number" as const, value: 0, es: j.es, en: j.en })),
      { id: "hours", type: "number", value: 0, es: "Horas extra de mano de obra", en: "Extra labor hours" },
      { id: "service_call", type: "check", value: false, es: "Cobrar visita de servicio", en: "Charge a service call" },
    ],
    compute: ({ num, check, line }) => {
      const counts = jobs.map((j) => [j, Math.floor(num(j.id))] as const);
      const jobCount = counts.reduce((n, [, c]) => n + c, 0);
      const hours = num("hours");
      const any = jobCount > 0 || hours > 0;
      const each = { es: "Por trabajo", en: "Each" };
      return {
        numbers: { jobCount, hours },
        summary: { es: `${jobCount} trabajo(s)${hours ? ` + ${hours} h` : ""}`, en: `${jobCount} job(s)${hours ? ` + ${hours} h` : ""}` },
        lines: lines(
          line(`${prefix}_service_call`, any && check("service_call") ? 1 : 0, { es: "1 visita", en: "1 visit" }),
          ...counts.flatMap(([j, c]) => [
            j.labor > 0 ? line(`${prefix}_${j.id}`, c, each) : null,
            j.parts ? line(`${prefix}_${j.id}_parts`, c, { es: "Partes", en: "Parts" }) : null,
          ]),
          line(`${prefix}_hour`, hours, { es: "Horas", en: "Hours" }),
        ),
      };
    },
  };
}
