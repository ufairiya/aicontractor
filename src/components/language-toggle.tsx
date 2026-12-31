import { getLocale } from "@/i18n/server";
import { setLanguage } from "@/server/actions";

export async function LanguageToggle() {
  const next = (await getLocale()) === "ta" ? "en" : "ta";
  return (
    <form action={setLanguage}>
      <button name="locale" value={next} lang={next} className="link min-h-11 px-1">
        {next === "ta" ? "தமிழ்" : "English"}
      </button>
    </form>
  );
}
