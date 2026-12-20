import type { Field } from "./table.ts";

/** What each field is called on the import screen. */
export const FIELD_LABELS: Record<Field, { es: string; en: string }> = {
  name: { es: "Nombre", en: "Name" },
  first: { es: "Primer nombre", en: "First name" },
  last: { es: "Apellido", en: "Last name" },
  company: { es: "Empresa", en: "Company" },
  mobile: { es: "Celular", en: "Mobile" },
  phone: { es: "Teléfono", en: "Phone" },
  email: { es: "Correo", en: "Email" },
  street: { es: "Dirección", en: "Address" },
  street2: { es: "Dirección 2 (apto.)", en: "Address 2 (apt.)" },
  city: { es: "Ciudad", en: "City" },
  state: { es: "Estado", en: "State" },
  zip: { es: "Código postal", en: "ZIP" },
  notes: { es: "Notas", en: "Notes" },
  tags: { es: "Etiquetas", en: "Tags" },
  source: { es: "Cómo te encontró", en: "How they found you" },
  item: { es: "Producto o servicio", en: "Product or service" },
  description: { es: "Descripción", en: "Description" },
  price: { es: "Precio", en: "Price" },
  unit: { es: "Unidad", en: "Unit" },
  type: { es: "Tipo", en: "Type" },
};
