import { paths } from '../router/paths.ts'

export interface SeoPage {
  path: string
  title: string
  description: string
  label?: string
}

interface Feature extends SeoPage {
  label: string
  heading: string
  intro: string
  sections: { heading: string; text: string }[]
}

export const SITE_NAME = 'Gym Decoded'

export const home: SeoPage = {
  path: '/',
  title: 'Gym Decoded – kalorický a tréninkový deník',
  description: 'Zapisuj jídlo, kalorie, makra i tréninky na jednom místě. Gym Decoded je česká webová aplikace pro sledování výživy, výkonu a pokroku.',
}

export const about: SeoPage = {
  path: paths.about,
  label: 'O aplikaci',
  title: 'O aplikaci a zdroje nutričních dat | Gym Decoded',
  description: 'Zjisti, odkud Gym Decoded čerpá data o potravinách, jaké licence se na ně vztahují a kde najdeš podmínky používání a informace o soukromí.',
}

export const features: Feature[] = [
  {
    path: '/funkce/kaloricky-denik',
    label: 'Kalorický deník',
    heading: 'Kalorický deník pro jídlo, makra a pitný režim',
    title: 'Kalorický deník a počítání maker | Gym Decoded',
    description: 'Zapisuj jídlo, sleduj kalorie, bílkoviny, sacharidy a tuky a nastav si vlastní denní cíle. Vyhledávej potraviny také podle čárového kódu.',
    intro: 'Zapiš snídani, oběd, večeři i svačiny a během dne uvidíš, kolik kalorií a makroživin už máš zapsaných. Zaznamenat můžeš také vodu, hmotnost a pohybovou aktivitu.',
    sections: [
      {
        heading: 'Zápis podle názvu, čárového kódu nebo vlastní potraviny',
        text: 'Vyhledej potravinu v katalogu, zkus načíst čárový kód z obalu nebo přidej vlastní položku. Při zápisu vyber porci a část dne. Zapsané jídlo můžeš později upravit, pokud se porce změní.',
      },
      {
        heading: 'Denní cíle a přehled makroživin',
        text: 'Nastav si cíle pro energii, bílkoviny, sacharidy a tuky. V deníku vidíš průběžný součet i to, kolik ti do jednotlivých cílů zbývá. V podrobnostech najdeš i další dostupné údaje, například cukry, vlákninu a nasycené mastné kyseliny.',
      },
      {
        heading: 'Jak číst neúplné nutriční údaje',
        text: 'Některé potraviny v katalogu mají jen část údajů. Deník tě na to upozorní a do součtů zahrne dostupné hodnoty. U neúplného záznamu si můžeš chybějící údaje ověřit na obalu nebo si založit vlastní potravinu.',
      },
    ],
  },
  {
    path: '/funkce/treninkovy-denik',
    label: 'Tréninkový deník',
    heading: 'Tréninkový deník pro posilovnu i kardio',
    title: 'Tréninkový deník a plánování tréninku | Gym Decoded',
    description: 'Sestav si trénink, zaznamenávej série, opakování a zátěž a sleduj historii. Gym Decoded eviduje silový trénink i kardio.',
    intro: 'Připrav si trénink dopředu a při cvičení zapisuj, co jsi skutečně odtrénoval. Při další návštěvě posilovny se můžeš vrátit k historii a porovnat vlastní výkony.',
    sections: [
      {
        heading: 'Sestav si vlastní trénink',
        text: 'Vyber cviky, seřaď je a nastav plánované série a opakování. Trénink si ulož pro příště a nejpoužívanější sestavy si označ hvězdičkou, aby byly v seznamu po ruce.',
      },
      {
        heading: 'Zaznamenej série, zátěž i kardio',
        text: 'Při tréninku můžeš u silových cviků zapisovat skutečnou zátěž a počet opakování. Mezi sériemi můžeš použít časovač odpočinku. U kardia lze zaznamenat čas a podle cviku třeba vzdálenost nebo rychlost.',
      },
      {
        heading: 'Vrať se k předchozím výkonům',
        text: 'Po dokončení najdeš trénink v historii včetně zaznamenaných sérií. Ve statistikách si pak můžeš otevřít konkrétní cvik a podívat se na vývoj zátěže nebo na odhad maxima pro jedno opakování.',
      },
    ],
  },
  {
    path: '/funkce/statistiky-pokroku',
    label: 'Statistiky pokroku',
    heading: 'Statistiky pokroku ve výživě a tréninku',
    title: 'Statistiky tréninku, výživy a hmotnosti | Gym Decoded',
    description: 'Sleduj vývoj hmotnosti, příjem energie i výkony v jednotlivých cvicích. Porovnej historii záznamů v přehledných statistikách.',
    intro: 'Jednotlivý den nebo série ukážou jen část příběhu. Gym Decoded ti pomůže projít starší záznamy a zjistit, jak se v čase mění příjem energie, hmotnost a výkony při tréninku.',
    sections: [
      {
        heading: 'Přehled výživy za delší období',
        text: 'V grafech výživy můžeš přepínat sledované období a porovnat příjem energie a makroživin napříč dny. Chceš-li ověřit čísla za konkrétní den, najdeš jednotlivá jídla v deníku.',
      },
      {
        heading: 'Historie hmotnosti',
        text: 'Přidej měření do deníku a sleduj, jak se hmotnost mění v čase. V grafu můžeš číst jednotlivá měření i trend podle svých záznamů.',
      },
      {
        heading: 'Výkon po jednotlivých cvicích',
        text: 'Otevři cvik ze seznamu statistik a projdi jeho historii. U vhodných silových cviků najdeš také odhad maxima pro jedno opakování (e1RM) vypočtený ze zaznamenané zátěže a počtu opakování.',
      },
    ],
  },
]

export const indexablePages = [home, ...features, about]

/** File names in src/assets/icons that the public pages inline. */
export type PublicIcon = 'barcode' | 'magnifying' | 'droplet' | 'fire' | 'dumbbell' | 'star' | 'scale' | 'chart' | 'check'

export const steps: { heading: string; text: string }[] = [
  { heading: 'Nastav si cíle', text: 'Zadej denní cíle pro energii, bílkoviny, sacharidy a tuky.' },
  { heading: 'Zapisuj jídlo a tréninky', text: 'Jídlo najdeš v katalogu nebo podle čárového kódu, trénink si sestavíš z cviků a při cvičení zapisuješ série.' },
  { heading: 'Sleduj pokrok', text: 'V historii a statistikách porovnáš své záznamy v čase.' },
]

export const highlights: { icon: PublicIcon; heading: string; text: string }[] = [
  { icon: 'barcode', heading: 'Čárový kód', text: 'Potravinu načteš přímo z obalu.' },
  { icon: 'magnifying', heading: 'České a slovenské potraviny', text: 'Katalog vychází z produktů prodávaných u nás.' },
  { icon: 'droplet', heading: 'Pitný režim', text: 'Zapiš si vodu během celého dne.' },
  { icon: 'fire', heading: 'Pohybová aktivita', text: 'Zaznamenej i pohyb mimo posilovnu.' },
  { icon: 'dumbbell', heading: 'Časovač odpočinku', text: 'Pohlídá pauzu mezi sériemi.' },
  { icon: 'star', heading: 'Oblíbené tréninky', text: 'Nejpoužívanější sestavy máš po ruce.' },
  { icon: 'scale', heading: 'Hmotnost', text: 'Měření i trend v jednom grafu.' },
  { icon: 'chart', heading: 'Odhad maxima (e1RM)', text: 'Spočítaný ze zátěže a počtu opakování.' },
]

export const faq: { question: string; answer: string; link?: { href: string; label: string } }[] = [
  {
    question: 'Je registrace zdarma?',
    answer: 'Ano. Účet si vytvoříš zdarma a hned můžeš zapisovat jídlo i tréninky.',
  },
  {
    question: 'Musím si něco instalovat?',
    answer: 'Ne. Gym Decoded je webová aplikace, otevřeš ji v prohlížeči na mobilu i počítači.',
  },
  {
    question: 'Odkud pocházejí údaje o potravinách?',
    answer: 'Katalog vychází z databáze Open Food Facts s výběrem produktů prodávaných v Česku a na Slovensku. Obecné potraviny čerpají také z referenční tabulky Ciqual.',
    link: { href: `${paths.about}#zdroje`, label: 'Zdroje nutričních dat' },
  },
  {
    question: 'Co když potravinu v katalogu nenajdu?',
    answer: 'Přidej si vlastní potravinu. Vlastní potraviny jsou soukromé a nikam se nepublikují.',
  },
  {
    question: 'Můžu sledovat i kardio?',
    answer: 'Ano. U kardia zaznamenáš čas a podle cviku třeba vzdálenost nebo rychlost.',
  },
]
