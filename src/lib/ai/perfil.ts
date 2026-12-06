/**
 * Perfil acadêmico da estudante (Configurações → Perfil), enviado logo depois das regras da plataforma em
 * toda chamada de IA, para a resposta usar a linguagem, as condutas e os exemplos do curso dela.
 */
import { preferencesStore } from "@/lib/preferences/store";

export function perfilDaEstudante(): string {
  const p = preferencesStore.get();
  const curso = p.course.trim();
  const linhas = [
    curso && `- Curso: ${curso}`,
    p.institution.trim() && `- Instituição: ${p.institution.trim()}`,
    p.semester.trim() && `- Semestre atual: ${p.semester.trim()}`,
    p.graduationYear.length === 4 && `- Formatura prevista: ${p.graduationYear}`,
  ].filter(Boolean);
  if (!linhas.length) return "";
  return [
    "PERFIL DA ESTUDANTE",
    ...linhas,
    curso
      ? `- Use a terminologia, os instrumentos de avaliação, o raciocínio diagnóstico, as condutas e os exemplos próprios de ${curso}, no nível de quem está nesse ponto do curso. Se alguma instrução citar outra profissão (por exemplo, diagnósticos de Enfermagem), adapte para o equivalente em ${curso}.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}
