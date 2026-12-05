# Testy egzaminacyjne – MVP

Offline aplikacja do nauki przez rozwiązywanie testów jednokrotnego i wielokrotnego wyboru.
Cała aplikacja to jeden plik `index.html` (HTML, CSS i czysty JavaScript). Nie ma backendu, logowania, bibliotek ani zasobów z CDN, a dane nie są nigdzie wysyłane.

## Struktura projektu

```
testy-egzaminacyjne/
├── index.html                  ← cała aplikacja
├── przyklady/
│   ├── przyklad-zestaw.json    ← zestaw przykładowy (10 pytań, jedno- i wielokrotny wybór)
│   └── ustawa-o-rachunkowosci.json
├── android-app/               ← projekt Capacitor (Android)
├── testy-automatyczne/
│   ├── test-e2e.js             ← 82 testy w przeglądarce (Playwright)
│   └── pliki/                  ← celowo błędne pliki JSON do testów walidacji
└── README.md
```

## Uruchomienie

**Najprościej:** otwórz `index.html` w przeglądarce (Chrome, Edge lub Firefox), np. dwukrotnym kliknięciem.

**Lokalny serwer (zalecany na komputerze):**
```bash
cd testy-egzaminacyjne
python3 -m http.server 8080
# otwórz http://localhost:8080
```

Przy pierwszym uruchomieniu aplikacja dodaje zestaw przykładowy. Możesz go usunąć i potem dodać ponownie przyciskiem na pustej bibliotece.

> Dane są zapisane w przeglądarce, osobno dla każdego adresu. `file:///…/index.html` i `http://localhost:8080` mają więc **osobne** biblioteki. Wyczyszczenie danych przeglądarki usuwa też zestawy i historię. Aby mieć kopię zestawu, użyj **Informacje → Eksportuj JSON**.

**Na telefonie, przed zbudowaniem APK:** uruchom serwer na komputerze (`python3 -m http.server 8080 --bind 0.0.0.0`) i otwórz na telefonie `http://<IP-komputera>:8080`, gdy oba urządzenia są w tej samej sieci Wi-Fi.

## Format pliku JSON

Gotowy prompt do generowania zestawów w czacie AI (ChatGPT, Claude, Gemini) jest w pliku [PROMPT-DO-CZATU.md](PROMPT-DO-CZATU.md).

```json
{
  "title": "Ustawa o rachunkowości",
  "category": "Rachunkowość",
  "description": "Test przygotowujący do egzaminu KNF",
  "questions": [
    {
      "id": "uor_001",
      "question": "Który element należy do sprawozdania finansowego?",
      "answers": ["Bilans", "Umowa spółki", "Prospekt emisyjny", "Deklaracja VAT"],
      "correctAnswers": [0],
      "explanation": "Bilans jest jednym z podstawowych elementów sprawozdania finansowego.",
      "multiple": false
    }
  ]
}
```

| Pole | Wymagane | Zasady |
|---|---|---|
| `title` | tak | niepusty tekst |
| `category`, `description` | nie | tekst |
| `questions` | tak | niepusta tablica |
| `id` | tak | tekst (albo liczba), unikalny w obrębie zestawu |
| `question` | tak | niepusty tekst |
| `answers` | tak | co najmniej 2 niepuste odpowiedzi, bez górnego limitu |
| `correctAnswers` | tak | tablica indeksów **liczonych od 0** (0 = A, 1 = B…), bez powtórzeń, w zakresie odpowiedzi |
| `explanation` | nie | tekst |
| `multiple` | nie | `true`/`false`. Gdy go brak, aplikacja ustala go sama: więcej niż 1 poprawna odpowiedź oznacza `true`. `false` przy kilku poprawnych odpowiedziach to błąd. |

Jeśli plik jest błędny, nic nie zostaje zapisane. Aplikacja pokazuje listę błędów z numerem i id pytania, np. `Pytanie nr 4 (id: "c"): "multiple" ma wartość false, ale wskazano 2 poprawne odpowiedzi.`

**Punktacja:** pytanie jest poprawne tylko wtedy, gdy zaznaczysz dokładnie wszystkie poprawne odpowiedzi i żadnej błędnej. Częściowe zaznaczenie liczy się jako błąd, a pytanie bez zaznaczenia jako „bez odpowiedzi”. Wynik procentowy to `poprawne / wszystkie`, zaokrąglony do liczby całkowitej.

## Funkcje

- **Biblioteka:** nazwa, kategoria, opis, liczba pytań i data dodania zestawu. Do tego import JSON, informacje o zestawie, eksport JSON i usuwanie (z potwierdzeniem).
- **Rozpocznij test (tryb egzaminu):** poprawne odpowiedzi nie są pokazywane do końca testu.
- **Tryb nauki:** przycisk „Sprawdź odpowiedź” od razu pokazuje poprawność i wyjaśnienie. Sprawdzona odpowiedź zostaje zablokowana.
- **Ekran testu:** jedno pytanie na ekranie, numer pytania, pasek postępu, lista numerów pytań (te z odpowiedzią są wyróżnione), przyciski „Poprzednie”, „Następne” i „Zakończ test”. Pytania można pomijać i zmieniać odpowiedzi. Gdy zostały pytania bez odpowiedzi, aplikacja prosi o potwierdzenie zakończenia.
- **Odporność na odświeżenie:** trwający test zapisuje się po każdej zmianie. Po odświeżeniu lub zamknięciu aplikacji wraca do tego samego pytania, a w bibliotece pojawia się baner „Kontynuuj / Porzuć”. Czas liczy się tylko wtedy, gdy ekran testu jest widoczny.
- **Wyniki:** liczba wszystkich, poprawnych, błędnych i pominiętych pytań, wynik procentowy i czas. Przegląd wszystkich pytań pokazuje Twoje odpowiedzi, poprawne odpowiedzi, status pytania i wyjaśnienie.
- **Historia:** zestaw, data i godzina, wynik, liczba poprawnych i błędnych odpowiedzi oraz czas. Kliknięcie wpisu otwiera wynik i przegląd, o ile zestaw nadal jest w bibliotece. Historię można wyczyścić.
- Jasny i ciemny motyw, który przełącza się automatycznie za systemem.

## Architektura (moduły w `index.html`)

| Moduł | Odpowiedzialność |
|---|---|
| `Utils`, `h()` | funkcje pomocnicze; bezpieczne tworzenie DOM (treść z JSON trafia do strony wyłącznie jako tekst) |
| `Settings` | localStorage, tylko drobne ustawienia (flaga zestawu przykładowego) |
| `DB` | IndexedDB z magazynami `sets`, `history` i `session` |
| `Validator` | parsowanie i walidacja JSON, normalizacja danych |
| `Importer` | odczyt pliku, walidacja i zapis |
| `Library` | lista, dodawanie, usuwanie i eksport zestawów |
| `Scoring` | obliczanie wyników |
| `QuizSession` | logika rozwiązywania: zaznaczanie, nawigacja, pomiar czasu |
| `SessionStore` | zapis trwającego testu |
| `HistoryRepo` | historia podejść |
| `QuizController` | łączy sesję, zapis i historię (start, wznowienie, zakończenie) |
| `Modal`, `Toast` | okna dialogowe i powiadomienia |
| `Router` | nawigacja przez `#hash`, działa z przyciskiem „Wstecz” w Androidzie |
| `Views` | renderowanie ekranów |
| `App` | inicjalizacja i akcje globalne |

Bezpieczeństwo: każda treść z JSON trafia do strony przez `textContent`, a nie przez `innerHTML`. Polityka CSP blokuje zasoby zewnętrzne. Działanie sprawdzono testem z kodem HTML i JavaScript w pytaniach.

## Testy automatyczne

Wymagają Node.js i Playwright z przeglądarką Chromium:
```bash
cd testy-egzaminacyjne/testy-automatyczne
npm init -y && npm install playwright && npx playwright install chromium
node test-e2e.js
```
Test przechodzi kolejno przez: import poprawny i błędny (składnia, pusty plik, zła struktura, duplikaty id, zakresy indeksów, typy pól), zabezpieczenie przed XSS, trwałość danych po odświeżeniu, test egzaminacyjny z pytaniami jednokrotnego i wielokrotnego wyboru (zmiana odpowiedzi, pomijanie, powrót, odświeżenie w trakcie), obliczenie wyniku (oczekiwane 10/6/2/2 = 60%), przegląd odpowiedzi, historię, tryb nauki, eksport z ponownym importem, usuwanie zestawu oraz brak poziomego przewijania przy szerokości 360, 390, 768 i 1440 px.

---

## Jak w przyszłości zbudować APK (Capacitor)

Aplikacja jest do tego przygotowana: działa offline, nawigacja korzysta z `#hash` (przycisk „Wstecz” w Androidzie cofa ekran), układ uwzględnia wcięcia ekranu (`safe-area`), a import pliku używa zwykłego `<input type="file">`, który Capacitor obsługuje.

### Wymagania
- Node.js (wersja LTS)
- Android Studio (z Android SDK i JDK, które instaluje Android Studio)

### Kroki
```bash
mkdir testy-apk && cd testy-apk
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android

# katalog z aplikacją webową
mkdir www
cp ../testy-egzaminacyjne/index.html www/

# konfiguracja: nazwa aplikacji, identyfikator pakietu, katalog www
npx cap init "Testy egzaminacyjne" pl.twojanazwa.testy --web-dir www

npx cap add android
npx cap sync android
```

Budowanie APK:
- **Android Studio:** `npx cap open android`, następnie *Build → Build App Bundle(s) / APK(s) → Build APK(s)*.
- **Z wiersza poleceń:**
  ```bash
  cd android
  ./gradlew assembleDebug      # Windows: gradlew.bat assembleDebug
  # plik: android/app/build/outputs/apk/debug/app-debug.apk
  ```

Po każdej zmianie `index.html` skopiuj go ponownie do `www/` i uruchom `npx cap sync android`.

### Instalacja bez Google Play (także Huawei)
Aplikacja nie korzysta z usług Google (GMS), więc działa również na telefonach Huawei z HMS.
1. Prześlij plik `.apk` na telefon (kabel, e-mail, chmura).
2. Otwórz go w menedżerze plików i zezwól na instalację z tego źródła (*Instaluj nieznane aplikacje*).

Wersja *debug* wystarcza do własnego użytku. Do dystrybucji przygotuj podpisaną wersję *release*: w Android Studio *Build → Generate Signed Bundle / APK → APK* i utwórz własny klucz (keystore). Zachowaj go, bo aktualizacje muszą być podpisane tym samym kluczem.

### Gotowy APK (zbudowany)
W katalogu `apk/`:
- `testy-egzaminacyjne-1.0.apk` – podpisana wersja release (Android 8.0+, Capacitor 9.1, pakiet `pl.testy.egzaminacyjne`),
- `podpis-aplikacji.zip` – klucz podpisu i hasło. **Zachowaj go** – aktualizacje muszą być podpisane tym samym kluczem,
- `projekt-capacitor.zip` – projekt Capacitor (bez `node_modules`) do budowania kolejnych wersji.

Budowanie kolejnej wersji (projekt jest w katalogu `android-app/`):
1. Rozpakuj `podpis-aplikacji.zip` tak, żeby powstał katalog `android-app/podpis/`. Ten katalog jest w `.gitignore` i nigdy nie trafia do repozytorium.
2. Podnieś `versionCode` (i `versionName`) w `android-app/android/app/build.gradle`.
3. Zbuduj:
   ```bash
   cd android-app
   npm install
   ./sync-www.sh                 # kopiuje ../index.html do www/ i robi `npx cap sync android` (CLI Capacitora 9 wymaga Node.js 24+)
   cd android && ./gradlew assembleRelease
   # wynik: android-app/android/app/build/outputs/apk/release/app-release.apk
   ```

W aplikacji APK:
- **Eksport JSON** działa przez systemowe okno „Udostępnij” (wtyczki `@capacitor/filesystem` i `@capacitor/share`), z którego można zapisać plik w Plikach, na Dysku albo wysłać go mailem. W przeglądarce eksport pobiera plik jak dotąd.
- **Przycisk „Wstecz”** w Androidzie cofa ekran (wtyczka `@capacitor/app`). Na ekranie głównym zamyka aplikację.
- **Dane** (IndexedDB) są zapisane w danych aplikacji. Przetrwają aktualizację, ale zostaną usunięte przy odinstalowaniu albo po użyciu „Wyczyść dane” w ustawieniach Androida.

## Czego nie przetestowano
- Testy przeprowadzono w Chromium (Playwright) z emulacją telefonu (Pixel 7, szerokość 360–1440 px, dotyk, tryb ciemny). **Nie testowano na fizycznym telefonie, w Firefoksie ani w Safari.**
- APK został zbudowany i zweryfikowany narzędziami Androida (podpis, manifest, zawartość), ale **nie był uruchomiony na telefonie ani w emulatorze**, bo środowisko budowania nie ma wirtualizacji. Działanie w WebView, eksport przez „Udostępnij” i przycisk „Wstecz” wymagają sprawdzenia na urządzeniu.
- Nie sprawdzano wyboru pliku w natywnych menedżerach plików Androida i Huawei. Pole wyboru celowo nie ma filtra typu pliku, bo część z tych menedżerów wyszarza pliki `.json`.
