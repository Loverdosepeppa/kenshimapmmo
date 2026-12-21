// Parties de `nomenclature.json` produites au build par le greffon `kenshi-map:nomenclature-split`.
declare module '*/nomenclature.json?base' {
  const value: import('./nomenclatureParts').NomenclatureBase;
  export default value;
}

declare module '*/nomenclature.json?official' {
  const value: import('./nomenclatureParts').NomenclatureOfficial;
  export default value;
}
