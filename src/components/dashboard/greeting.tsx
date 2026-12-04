import { useNow } from "@/hooks/use-now";
import { usePreferences } from "@/lib/preferences/store";

function greetingFor(hour: number) {
  if (hour < 5) return "Boa noite";
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function Greeting() {
  const now = useNow();
  const { userName } = usePreferences();
  const firstName = userName.trim().split(/\s+/)[0];
  const date = now
    ? new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(now)
    : " ";
  return (
    <>
      <p className="mb-2 text-[13px] font-medium text-muted first-letter:uppercase">{date}</p>
      <h1 className="text-[28px] leading-tight font-medium text-text sm:text-[34px]">
        {now ? greetingFor(now.getHours()) : "Olá"}
        {firstName ? `, ${firstName}` : ""}
      </h1>
    </>
  );
}
