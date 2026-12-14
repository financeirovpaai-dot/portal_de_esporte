export function atletaCompativelComCategoria(
  nascimento: Date,
  inicioCompeticao: Date | null,
  idadeMin: number | null,
  idadeMax: number | null,
) {
  if (!inicioCompeticao || (idadeMin == null && idadeMax == null)) return false;

  let idade = inicioCompeticao.getUTCFullYear() - nascimento.getUTCFullYear();
  const mesInicio = inicioCompeticao.getUTCMonth();
  const diaInicio = inicioCompeticao.getUTCDate();
  if (mesInicio < nascimento.getUTCMonth() ||
    (mesInicio === nascimento.getUTCMonth() && diaInicio < nascimento.getUTCDate())) {
    idade -= 1;
  }
  if (idade < 0) return false;
  return (idadeMin == null || idade >= idadeMin) && (idadeMax == null || idade <= idadeMax);
}
