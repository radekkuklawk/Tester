# Jak generować pliki JSON z pytaniami przy pomocy czatu AI

Działa z ChatGPT, Claude, Gemini, Copilotem i innymi czatami.

## Sposób użycia
1. Skopiuj cały prompt z ramki poniżej i wklej go do czatu.
2. Uzupełnij pola w nawiasach kwadratowych `[...]`.
3. Na końcu promptu wklej materiał źródłowy: tekst ustawy, notatki albo rozdział. Możesz też dołączyć plik PDF.
4. Skopiuj odpowiedź czatu do pliku tekstowego z rozszerzeniem `.json`, np. `uor-czesc-1.json`, i zapisz go w kodowaniu UTF-8.
5. Zaimportuj plik w aplikacji („Importuj JSON”). Jeśli plik ma błędy, aplikacja wypisze je z numerem pytania. Wklej tę listę do czatu z prośbą: „Popraw te błędy i wygeneruj cały plik jeszcze raz”.

## Prompt do skopiowania

```text
Jesteś ekspertem w przygotowywaniu testów egzaminacyjnych. Na podstawie materiału źródłowego podanego na końcu przygotuj zestaw pytań testowych jako plik JSON do importu w mojej aplikacji.

PARAMETRY ZESTAWU
- Tytuł zestawu: [np. Ustawa o rachunkowości – rozdział 1]
- Kategoria: [np. Rachunkowość]
- Opis: [np. Test przygotowujący do egzaminu KNF]
- Prefiks identyfikatorów: [np. uor]
- Liczba pytań: [np. 30]
- Udział pytań wielokrotnego wyboru: [np. około 25%]
- Liczba odpowiedzi w pytaniu: [np. 4]
- Poziom trudności: [np. jak na egzaminie państwowym]

FORMAT – zwróć WYŁĄCZNIE poprawny JSON (bez komentarzy, bez tekstu przed i po, bez bloku ```), dokładnie w tej strukturze:
{
  "title": "…",
  "category": "…",
  "description": "…",
  "questions": [
    {
      "id": "uor_001",
      "question": "Treść pytania?",
      "answers": ["Odpowiedź A", "Odpowiedź B", "Odpowiedź C", "Odpowiedź D"],
      "correctAnswers": [0],
      "explanation": "Krótkie wyjaśnienie z odwołaniem do źródła, np. art. 3 ust. 1 pkt 9.",
      "multiple": false
    }
  ]
}

ZASADY TECHNICZNE (obowiązkowe)
1. "id" to tekst: prefiks, podkreślnik i numer z trzema cyframi (uor_001, uor_002, …). Każde id musi być unikalne.
2. "answers" to tablica co najmniej 2 niepustych tekstów, bez liter A/B/C/D na początku. Aplikacja dodaje litery sama.
3. "correctAnswers" to tablica indeksów poprawnych odpowiedzi LICZONYCH OD ZERA: 0 = pierwsza odpowiedź, 1 = druga, 2 = trzecia, 3 = czwarta. Zawsze tablica, nawet przy jednej odpowiedzi, np. [2]. Bez powtórzeń i bez indeksów spoza listy.
4. "multiple": true, gdy poprawnych odpowiedzi jest więcej niż jedna, w przeciwnym razie false. W treści pytania wielokrotnego wyboru dopisz „(zaznacz wszystkie poprawne)”.
5. "explanation" to 1–3 zdania wyjaśnienia, najlepiej z podstawą (artykuł, paragraf, strona).
6. Poprawny JSON: cudzysłowy "…" wokół kluczy i tekstów, brak przecinka po ostatnim elemencie listy, cudzysłów wewnątrz tekstu zapisany jako \" albo zastąpiony polskim „…”. Polskie znaki zapisuj normalnie.

ZASADY MERYTORYCZNE
7. Opieraj się wyłącznie na podanym materiale. Nie wymyślaj przepisów, liczb ani terminów. Jeśli materiał czegoś nie rozstrzyga, nie twórz o to pytania.
8. Pozycję poprawnej odpowiedzi losuj: w całym zestawie każda pozycja (0, 1, 2, 3) ma być poprawna mniej więcej równie często.
9. Błędne odpowiedzi mają być wiarygodne, podobnej długości i stylu jak poprawna. Poprawna odpowiedź nie może się wyróżniać długością ani szczegółowością.
10. Nie używaj odpowiedzi „wszystkie powyższe” ani „żadna z powyższych”. Unikaj podwójnych zaprzeczeń. Każde pytanie ma mieć jednoznaczną odpowiedź.
11. Pytania nie mogą się powtarzać ani podpowiadać sobie nawzajem.

KONTROLA PRZED ODDANIEM – sprawdź po cichu każde pytanie:
- czy odpowiedź pod indeksem z "correctAnswers" to naprawdę poprawna odpowiedź (najczęstszy błąd to pomyłka o 1),
- czy "multiple" zgadza się z liczbą poprawnych odpowiedzi,
- czy id są kolejne i unikalne,
- czy cały wynik to jeden poprawny obiekt JSON.

Jeśli liczba pytań nie mieści się w jednej odpowiedzi, wygeneruj tyle pełnych pytań, ile się zmieści, i zakończ poprawnym JSON. Napiszę „dalej”, a wtedy wygenerujesz NOWY, kompletny plik JSON z tymi samymi polami title/category/description (do tytułu dopisz „– część 2”) i z numeracją id kontynuowaną od miejsca, w którym skończyłeś.

MATERIAŁ ŹRÓDŁOWY:
[wklej tutaj tekst albo napisz „w załączonym pliku”]
```

## Dobre praktyki
- **Partie po 20–40 pytań.** Przy dłuższych odpowiedziach czaty częściej ucinają JSON w połowie albo mylą indeksy. Każdą partię importuj jako osobny zestaw („część 1”, „część 2”…).
- **Jeden temat albo rozdział na zestaw.** Ułatwia to naukę i późniejsze poprawki.
- **Sprawdzaj merytorykę.** Czat potrafi się pomylić, szczególnie przy przepisach i liczbach. Po pierwszym podejściu przejrzyj odpowiedzi w trybie nauki i popraw błędne pytania w pliku albo poproś czat o poprawkę konkretnego id.
- **Szybka kontrola indeksów w osobnej wiadomości:**
  „Dla każdego pytania wypisz: id, treść poprawnej odpowiedzi według correctAnswers. Nie zmieniaj pliku.”
  Od razu widać, czy któreś pytanie wskazuje złą odpowiedź.
- **Na telefonie:** odpowiedź czatu zapisz np. aplikacją do notatek lub edytorem tekstu jako plik `.json` (nie `.txt`), albo wygeneruj plik na komputerze i prześlij go na telefon.
- **Poprawki istniejącego zestawu:** zrób w aplikacji „Informacje → Eksportuj JSON”, wklej plik do czatu z prośbą o zmiany, potem zaimportuj nową wersję i usuń starą.

## Najczęstsze błędy importu i jak je naprawić
| Komunikat aplikacji | Przyczyna | Co napisać czatowi |
|---|---|---|
| „Plik nie zawiera poprawnego formatu JSON” | ucięta odpowiedź, tekst albo ``` wokół JSON, przecinek na końcu listy | „Zwróć sam poprawny JSON, bez żadnego tekstu ani bloków kodu.” |
| „indeks w correctAnswers jest poza zakresem” | indeksy liczone od 1 zamiast od 0 | „Indeksy correctAnswers liczymy od 0. Popraw cały plik.” |
| „multiple ma wartość false, ale wskazano 2 poprawne” | niespójne pole multiple | „Ustaw multiple: true tam, gdzie jest więcej niż jedna poprawna odpowiedź.” |
| „zduplikowane id” | powtórzona numeracja przy kontynuacji | „Ponumeruj id od nowa, kolejno i bez powtórzeń.” |
