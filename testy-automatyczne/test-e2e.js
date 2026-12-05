const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const APP = 'file://' + path.join(ROOT, 'index.html');
const FX = path.join(__dirname, 'pliki');
const SHOTS = path.join(__dirname, 'zrzuty');
fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
function check(cond, msg) {
  if (cond) { passed++; console.log('  ✓ ' + msg); }
  else { failed++; console.log('  ✗ ' + msg); }
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'], acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  const modalText = () => page.locator('.modal').innerText();
  const closeModal = () => page.locator('.modal .btn').last().click();
  const cards = () => page.locator('.set-card');
  async function importFile(file) {
    await page.locator('#file-input').setInputFiles(file);
    await page.waitForTimeout(300);
  }

  console.log('1. Start i przykładowy zestaw');
  await page.goto(APP);
  await page.waitForSelector('.set-card');
  check(await cards().count() === 1, 'przykładowy zestaw dodany przy pierwszym uruchomieniu');
  check((await cards().first().innerText()).includes('10 pytań'), 'karta pokazuje liczbę pytań');
  await page.screenshot({ path: `${SHOTS}/01-biblioteka.png` });

  console.log('2. Import JSON – poprawny plik');
  await importFile(path.join(ROOT, 'przyklady/') + 'ustawa-o-rachunkowosci.json');
  check(await cards().count() === 2, 'poprawny plik zaimportowany');
  check((await page.locator('.toast').first().innerText()).includes('Ustawa o rachunkowości'), 'komunikat o imporcie');
  const firstCard = await cards().first().innerText();
  check(firstCard.includes('Ustawa o rachunkowości') && firstCard.includes('Rachunkowość') && firstCard.includes('Test przygotowujący') && firstCard.includes('1 pytanie') && firstCard.includes('Dodano'), 'karta: nazwa, kategoria, opis, liczba pytań, data');

  console.log('3. Import JSON – błędne pliki');
  await importFile(`${FX}/syntax.json`);
  check((await modalText()).includes('nie zawiera poprawnego formatu JSON'), 'błąd składni JSON → czytelny komunikat');
  await closeModal();
  await importFile(`${FX}/array.json`);
  check((await modalText()).includes('musi zawierać obiekt JSON'), 'tablica zamiast obiektu → komunikat');
  await closeModal();
  await importFile(`${FX}/empty.json`);
  check((await modalText()).includes('pusty'), 'pusty plik → komunikat');
  await closeModal();
  await importFile(`${FX}/invalid.json`);
  const inv = await modalText();
  console.log('     ' + inv.split('\n').join('\n     '));
  check(inv.includes('"title"'), 'brak tytułu wykryty');
  check(inv.includes('"category"'), 'zły typ kategorii wykryty');
  check(inv.includes('zduplikowane id'), 'zduplikowane id wykryte');
  check(inv.includes('co najmniej 2 odpowiedzi'), 'za mało odpowiedzi wykryte');
  check(inv.includes('"multiple" ma wartość false'), 'multiple=false przy kilku poprawnych wykryte');
  check(inv.includes('musi być tablicą'), 'correctAnswers nie-tablica wykryte');
  check(inv.includes('poza zakresem') || inv.includes('puste'), 'indeks poza zakresem / pusta odpowiedź wykryte');
  check(inv.includes('"explanation" musi być tekstem'), 'zły typ wyjaśnienia wykryty');
  await page.screenshot({ path: `${SHOTS}/02-blad-importu.png` });
  await closeModal();
  check(await cards().count() === 2, 'błędne pliki nie zostały zapisane');
  check(errors.length === 0, 'brak błędów JS po błędnych importach');

  console.log('4. Bezpieczne wyświetlanie treści (XSS)');
  await importFile(`${FX}/xss.json`);
  check(await cards().count() === 3, 'zestaw z HTML w treści zaimportowany');
  check((await cards().first().innerText()).includes('<img src=x'), 'HTML wyświetlony jako tekst');
  check(await page.evaluate(() => window.__xss === undefined), 'kod z JSON nie został wykonany (biblioteka)');

  console.log('5. Trwałość po odświeżeniu');
  await page.reload();
  await page.waitForSelector('.set-card');
  check(await cards().count() === 3, 'zestawy zachowane po odświeżeniu');

  console.log('6. Test egzaminacyjny (jednokrotny + wielokrotny wybór)');
  const sample = cards().filter({ hasText: 'zestaw przykładowy' });
  await sample.getByRole('button', { name: 'Rozpocznij test' }).click();
  await page.waitForSelector('.question-text');
  const opt = i => page.locator('.option').nth(i);
  const next = () => page.getByRole('button', { name: 'Następne' }).click();
  const prev = () => page.getByRole('button', { name: 'Poprzednie' }).click();
  const status = () => page.locator('.quiz-status').innerText();

  check((await status()).includes('Pytanie 1 z 10'), 'numer pytania');
  check(await page.getByRole('button', { name: 'Poprzednie' }).isDisabled(), '„Poprzednie” wyłączone na 1. pytaniu');
  await opt(0).click();                                   // q1: A (poprawna)
  check(await opt(0).getAttribute('aria-checked') === 'true', 'zaznaczenie odpowiedzi');
  await opt(1).click();                                   // zmiana na B
  check(await opt(0).getAttribute('aria-checked') === 'false' && await opt(1).getAttribute('aria-checked') === 'true', 'pojedynczy wybór: zmiana odpowiedzi odznacza poprzednią');
  await opt(0).click();                                   // z powrotem A
  check(await page.locator('.option.is-correct, .option.is-wrong, .feedback').count() === 0, 'tryb egzaminu nie ujawnia poprawnych odpowiedzi');
  await next();
  check((await page.locator('.question-card .chip').innerText()).includes('Wielokrotny'), 'oznaczenie pytania wielokrotnego wyboru');
  await opt(0).click(); await opt(1).click(); await opt(2).click(); await opt(3).click(); await opt(3).click(); // q2: A,B,C
  check(await page.locator('.option[aria-checked="true"]').count() === 3, 'wielokrotny wybór: 3 zaznaczone odpowiedzi');
  await next(); await opt(0).click();                     // q3: A (błędna)
  await next();                                           // q4: pominięte
  await next(); await opt(2).click();                     // q5: C (poprawna)
  await page.screenshot({ path: `${SHOTS}/03-pytanie.png` });
  await next(); await opt(1).click();                     // q6: B (poprawna)
  await next(); await opt(0).click();                     // q7: A (błędna – zmienimy później)
  await next(); await opt(0).click();                     // q8: tylko A (częściowo → błędna)
  check((await status()).includes('Odpowiedziano: 7/10'), 'licznik odpowiedzi');
  const width = await page.locator('.progress > span').evaluate(e => e.style.width);
  check(width === '70%', 'pasek postępu 70%');
  check(await page.locator('.qdot.answered').count() === 7, 'pytania z odpowiedzią oznaczone na liście');

  console.log('7. Odświeżenie w trakcie testu');
  await page.waitForTimeout(1200);
  await page.reload();
  await page.waitForSelector('.question-text');
  check((await status()).includes('Pytanie 8 z 10'), 'po odświeżeniu wrócono do tego samego pytania');
  check((await status()).includes('Odpowiedziano: 7/10'), 'odpowiedzi zachowane po odświeżeniu');
  await prev();                                           // powrót do q7
  check(await opt(0).getAttribute('aria-checked') === 'true', 'powrót do wcześniejszego pytania pokazuje zapamiętaną odpowiedź');
  await opt(1).click();                                   // q7: zmiana na B (poprawna)
  await page.locator('.qdot').nth(8).click();             // skok do q9 przez listę
  check((await status()).includes('Pytanie 9 z 10'), 'nawigacja przez listę numerów');
  await opt(3).click();                                   // q9: D – trwale (poprawna)
  await next();                                           // q10: pominięte
  check(await page.getByRole('button', { name: 'Następne' }).count() === 0, 'na ostatnim pytaniu przycisk zmienia się w „Zakończ test”');

  console.log('8. Zakończenie i wyniki');
  await page.locator('.bottom-bar').getByRole('button', { name: 'Zakończ test' }).click();
  check((await modalText()).includes('Pozostało 2 pytania bez odpowiedzi'), 'potwierdzenie przy pytaniach bez odpowiedzi');
  await page.getByRole('button', { name: 'Wróć do testu' }).click();
  check((await status()).includes('Pytanie 10'), 'anulowanie pozostawia w teście');
  await page.locator('.bottom-bar').getByRole('button', { name: 'Zakończ test' }).click();
  await page.locator('.modal').getByRole('button', { name: 'Zakończ test' }).click();
  await page.waitForSelector('.ring');
  const res = await page.locator('main').innerText();
  console.log('     ' + res.replace(/\n+/g, ' | '));
  check(await page.locator('.ring-value').innerText() === '60%', 'wynik 60%');
  const stats = await page.locator('.stat-value').allInnerTexts();
  check(JSON.stringify(stats) === JSON.stringify(['10', '6', '2', '2']), 'wszystkie 10 / poprawne 6 / błędne 2 / bez odp. 2');
  check(/\d+ s/.test(await page.locator('.time-row strong').innerText()), 'czas rozwiązywania wyświetlony');
  await page.screenshot({ path: `${SHOTS}/04-wynik.png` });

  console.log('9. Przegląd odpowiedzi');
  await page.getByRole('button', { name: 'Przejrzyj odpowiedzi' }).click();
  await page.waitForSelector('.review-card');
  const rc = page.locator('.review-card');
  check(await rc.count() === 10, '10 pytań w przeglądzie');
  check((await rc.nth(0).innerText()).includes('Poprawna'), 'q1 oznaczone jako poprawne');
  check((await rc.nth(2).innerText()).includes('Błędna'), 'q3 oznaczone jako błędne');
  check((await rc.nth(3).innerText()).includes('Brak odpowiedzi'), 'q4 oznaczone jako bez odpowiedzi');
  check(await rc.nth(7).locator('.is-missed').count() === 1 && await rc.nth(7).locator('.is-correct').count() === 1, 'q8: poprawne wyróżnione, pominięta poprawna zaznaczona');
  check(await rc.nth(2).locator('.is-wrong').count() === 1, 'q3: błędna odpowiedź użytkownika wyróżniona');
  check((await rc.nth(0).innerText()).includes('Bilans jest jednym'), 'wyjaśnienie wyświetlone');
  check(await rc.nth(9).locator('.explanation').count() === 0, 'brak wyjaśnienia gdy go nie ma w JSON');
  await page.screenshot({ path: `${SHOTS}/05-przeglad.png`, fullPage: false });
  await rc.nth(7).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/05b-przeglad-q8.png` });

  console.log('10. Historia');
  await page.goto(APP + '#/history');
  await page.waitForSelector('.history-item');
  const hi = await page.locator('.history-item').first().innerText();
  check(hi.includes('60%') && hi.includes('6 poprawnych') && hi.includes('2 błędnych') && hi.includes('zestaw przykładowy'), 'wpis historii: nazwa, wynik, poprawne, błędne');
  await page.reload();
  await page.waitForSelector('.history-item');
  check(await page.locator('.history-item').count() === 1, 'historia zachowana po odświeżeniu');
  await page.screenshot({ path: `${SHOTS}/06-historia.png` });
  await page.locator('.history-item').first().click();
  await page.waitForSelector('.ring');
  check(await page.locator('.ring-value').innerText() === '60%', 'otwarcie wyniku z historii');

  console.log('11. Tryb nauki');
  await page.goto(APP + '#/');
  await page.waitForSelector('.set-card');
  await cards().filter({ hasText: 'zestaw przykładowy' }).getByRole('button', { name: 'Tryb nauki' }).click();
  await page.waitForSelector('.question-text');
  const checkBtn = page.getByRole('button', { name: 'Sprawdź odpowiedź' });
  check(await checkBtn.isDisabled(), '„Sprawdź” wyłączone bez odpowiedzi');
  await opt(2).click(); await checkBtn.click();
  check((await page.locator('.feedback').innerText()).includes('Błędna odpowiedź'), 'informacja o błędnej odpowiedzi');
  check(await page.locator('.option.is-missed').count() === 1, 'poprawna odpowiedź ujawniona po sprawdzeniu');
  check(await opt(0).isDisabled(), 'odpowiedź zablokowana po sprawdzeniu');
  await page.screenshot({ path: `${SHOTS}/07-nauka.png` });
  await next();
  await opt(0).click(); await opt(1).click(); await opt(2).click(); await checkBtn.click();
  check((await page.locator('.feedback').innerText()).includes('Dobra odpowiedź'), 'wielokrotny wybór sprawdzony jako poprawny');
  check(await page.locator('.qdot.wrong').count() === 1 && await page.locator('.qdot.correct').count() === 1, 'lista pytań pokazuje wynik w trybie nauki');

  console.log('12. Niedokończony test w bibliotece + porzucenie');
  await page.locator('.quiz-top .btn-icon').click();
  await page.waitForSelector('.banner');
  check((await page.locator('.banner').innerText()).includes('Tryb nauki'), 'baner „niedokończony test”');
  await page.locator('.banner').getByRole('button', { name: 'Kontynuuj' }).click();
  await page.waitForSelector('.question-text');
  check((await status()).includes('Pytanie 2 z 10'), 'kontynuacja od miejsca przerwania');
  await page.goBack();
  await page.waitForSelector('.banner');
  await page.locator('.banner').getByRole('button', { name: 'Porzuć' }).click();
  await page.locator('.modal').getByRole('button', { name: 'Porzuć' }).click();
  await page.waitForTimeout(300);
  check(await page.locator('.banner').count() === 0, 'test porzucony');

  console.log('13. Informacje i eksport');
  await cards().filter({ hasText: 'zestaw przykładowy' }).getByRole('button', { name: /Informacje/ }).click();
  const info = await modalText();
  check(info.includes('Wielokrotny wybór') && info.includes('Data dodania'), 'okno informacji o zestawie');
  await page.screenshot({ path: `${SHOTS}/08-info.png` });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Eksportuj JSON' }).click()]);
  const out = path.join(SHOTS, 'export.json');
  await dl.saveAs(out);
  const exported = JSON.parse(fs.readFileSync(out, 'utf8'));
  const original = JSON.parse(fs.readFileSync(path.join(ROOT, 'przyklady/') + 'przyklad-zestaw.json', 'utf8'));
  check(dl.suggestedFilename().endsWith('.json'), 'nazwa pliku eksportu: ' + dl.suggestedFilename());
  check(JSON.stringify(exported) === JSON.stringify(original), 'eksport identyczny z plikiem źródłowym');
  await importFile(out);
  check(await cards().count() === 4, 'wyeksportowany plik można ponownie zaimportować');

  console.log('14. XSS w teście i przeglądzie');
  await cards().filter({ hasText: 'Tytuł' }).getByRole('button', { name: 'Tryb nauki' }).click();
  await page.waitForSelector('.question-text');
  await opt(1).click(); await page.getByRole('button', { name: 'Sprawdź odpowiedź' }).click();
  check((await page.locator('.question-text').innerText()).includes('<img'), 'HTML w pytaniu jako tekst');
  check(await page.evaluate(() => window.__xss === undefined && !document.querySelector('.question-card img, .question-card b, .question-card i')), 'kod z JSON nie został wykonany (test)');
  await page.getByRole('button', { name: 'Zakończ test' }).first().click();
  await page.waitForSelector('.ring');
  check(await page.locator('.ring-value').innerText() === '100%', 'wynik 100% dla 1/1');

  console.log('15. Usuwanie zestawu');
  await page.goto(APP + '#/');
  await page.waitForSelector('.set-card');
  const before = await cards().count();
  await cards().first().getByRole('button', { name: /Usuń/ }).click();
  await page.locator('.modal').getByRole('button', { name: 'Usuń' }).click();
  await page.waitForTimeout(300);
  check(await cards().count() === before - 1, 'zestaw usunięty');
  await page.reload(); await page.waitForSelector('.set-card');
  check(await cards().count() === before - 1, 'usunięcie trwałe po odświeżeniu');

  console.log('16. Responsywność – brak poziomego przewijania');
  const sizes = [[360, 740], [390, 844], [768, 1024], [1440, 900]];
  for (const [w, hgt] of sizes) {
    await page.setViewportSize({ width: w, height: hgt });
    for (const route of ['#/', '#/history']) {
      await page.goto(APP + route); await page.waitForTimeout(200);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(ov <= 0, `${w}x${hgt} ${route}: brak przepełnienia (${ov})`);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(APP + '#/'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOTS}/09-desktop.png` });

  console.log('17. Błędy JS w konsoli');
  check(errors.length === 0, 'brak błędów: ' + JSON.stringify(errors));

  await browser.close();

  // Osobny kontekst: telefon 360 px, ekran testu z długim tekstem + tryb ciemny
  const b2 = await chromium.launch();
  const c2 = await b2.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
  const p2 = await c2.newPage();
  await p2.goto(APP); await p2.waitForSelector('.set-card');
  await p2.screenshot({ path: `${SHOTS}/10-ciemny-biblioteka.png` });
  await p2.locator('.set-card').first().getByRole('button', { name: 'Rozpocznij test' }).tap();
  await p2.waitForSelector('.question-text');
  await p2.locator('.option').nth(0).tap();
  const ov2 = await p2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(ov2 <= 0, '360px ekran testu (dotyk): brak przepełnienia');
  const tgt = await p2.$$eval('.option, .bottom-bar .btn, .qdot', els => Math.min(...els.map(e => e.getBoundingClientRect().height)));
  check(tgt >= 40, `minimalna wysokość elementów dotykowych: ${tgt}px`);
  await p2.screenshot({ path: `${SHOTS}/11-ciemny-test.png` });
  await b2.close();

  console.log(`\nWYNIK: ${passed} OK, ${failed} błędów`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
