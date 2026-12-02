import Link from "next/link";
import { Flame } from "lucide-react";
import { getCurrentPerson } from "@/lib/current-person";
import { isPreFt2Newcomer } from "@/lib/parcours";
import { peutVoirPlanPerso } from "@/lib/plan-perso";
import { peutVoirSysteme } from "@/lib/systeme";
import { SidebarNav, MobileNav } from "@/components/sidebar-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { IdeaCapture } from "@/components/idea-capture";
import { ChatDock } from "@/components/chat-dock";
import { OnlineList, OnlinePill, PresenceTracker } from "@/components/presence";
import { signOut } from "./actions";
import { getImpersonationTargetName, stopImpersonation } from "./admin/impersonation-actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const person = await getCurrentPerson();
  const impersonatedName = await getImpersonationTargetName();

  if (!person) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="text-[10px] font-semibold tracking-[2px] text-muted">
          PREPARED MINDS TEAM
        </div>
        <h1 className="font-serif text-2xl font-semibold text-ink">CRM</h1>
        <p className="text-sm text-muted">
          Ton compte est créé, mais aucune fiche ne lui est encore associée. Demande
          à ton sponsor (ou à l&apos;administrateur) de t&apos;ajouter dans l&apos;équipe avec la
          même adresse email que celle utilisée ici.
        </p>
        <form action={signOut}>
          <button className="rounded-lg border border-line px-4 py-2 text-sm text-muted">
            Déconnexion
          </button>
        </form>
      </div>
    );
  }

  return (
    <div
      className={`mx-auto flex min-h-screen max-w-[1240px] flex-col md:flex-row ${impersonatedName ? "pt-9" : ""}`}
    >
      {impersonatedName && (
        <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-gold px-4 py-2 text-xs font-bold text-night">
          <span>Tu agis en tant que {impersonatedName}</span>
          <form action={stopImpersonation}>
            <button className="rounded-full border border-night/30 px-2.5 py-0.5 text-[11px]">
              Quitter
            </button>
          </form>
        </div>
      )}
      <aside
        className={`sticky hidden h-screen w-60 flex-shrink-0 flex-col border-r border-line p-4 md:flex ${impersonatedName ? "top-9" : "top-0"}`}
      >
        <div className="mb-7 pl-1">
          <div className="text-[10px] font-semibold tracking-[2px] text-muted">
            PREPARED MINDS TEAM
          </div>
          <h1 className="mt-0.5 font-serif text-2xl font-semibold text-ink">CRM</h1>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <SidebarNav isAdmin={person.is_admin} isTrial={person.status === "essai"} isNewcomer={isPreFt2Newcomer(person)} hasPlan={peutVoirPlanPerso(person)} hasSysteme={peutVoirSysteme(person)} />
        </div>
        <div className="mt-auto border-t border-line pt-3">
          <Link href="/activite" className="mb-3 block max-h-28 overflow-y-auto">
            <OnlineList meId={person.id} />
          </Link>
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span>
              {person.name} <span className="text-[#5a6b85]">· {person.rank}</span>
            </span>
            <ThemeToggle />
          </div>
          <form action={signOut}>
            <button className="w-full rounded-lg border border-line px-3 py-1.5 text-xs text-muted">
              Déconnexion
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between px-4 pb-2 pt-5 md:hidden">
          <div>
            <div className="text-[10px] font-semibold tracking-[2px] text-muted">
              PREPARED MINDS TEAM
            </div>
            <h1 className="mt-0.5 font-serif text-2xl font-semibold text-ink">CRM</h1>
          </div>
          <div className="flex items-center gap-2">
            <OnlinePill meId={person.id} />
            <div className="flex items-center gap-1 rounded-full border border-line bg-card px-3 py-1.5">
              <Flame size={16} className="text-gold-light" />
            </div>
            <ThemeToggle className="flex items-center justify-center rounded-lg border border-line bg-card px-2.5 py-1.5 text-muted" />
            <form action={signOut}>
              <button className="rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted">
                Déconnexion
              </button>
            </form>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 pb-24 md:mx-auto md:w-full md:max-w-3xl md:px-0 md:py-8">
          {children}
        </main>

        <MobileNav isAdmin={person.is_admin} isTrial={person.status === "essai"} isNewcomer={isPreFt2Newcomer(person)} hasPlan={peutVoirPlanPerso(person)} hasSysteme={peutVoirSysteme(person)} />
      </div>
      <IdeaCapture />
      {!impersonatedName && <ChatDock meId={person.id} isAdmin={person.is_admin} />}
      <PresenceTracker paused={!!impersonatedName} />
    </div>
  );
}
