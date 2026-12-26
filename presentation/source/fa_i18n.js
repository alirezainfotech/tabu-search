/* Persian deck only: translates the text that widgets write at run time, and turns digits Persian.
   Rules apply to single text nodes, so a sentence split by <em>/<b> is matched piece by piece. */
(function () {
  const R = [
    // leftovers found by the slide scan
    [/^start$/, "شروع"], [/^stuck!$/, "گیر افتاد!"], [/^worse step, but allowed$/, "گام بدتر، ولی مجاز"], [/^best answer$/, "بهترین جواب"],
    [/^← newest$/, "← جدیدترین"], [/^oldest →$/, "قدیمی‌ترین →"], [/^step ([\d,]+)$/, "گام $1"], [/^(\d+) steps? left$/, "$1 گام مانده"],
    [/^shake!$/, "تکان!"], [/^Tabu\?$/, "ممنوع است؟"], [/^Stuck\?$/, "گیر کرده؟"],
    [/^seat (\d+)$/, "صندلی $1"], [/^cost:\s*$/, "هزینه: "], [/^Tabu list$/, "فهرست ممنوعه"],
    [/^Two pairs of classmates sit side by side: 3 × 1000 each\.$/, "دو جفت هم‌رشته‌ای کنار هم نشسته‌اند: هرکدام ۳ × ۱۰۰۰."],
    [/^Score every swap: compute Δ for each one\.$/, "به هر جابه‌جایی امتیاز می‌دهیم: Δ هرکدام را حساب می‌کنیم."],
    [/^Best move: swap seats 2 and 3\. Swapping 1 and 4 is just as good; we pick one\.$/, "بهترین حرکت: جابه‌جایی صندلی ۲ و ۳. جابه‌جایی ۱ و ۴ هم به همان خوبی است؛ یکی را انتخاب می‌کنیم."],
    [/^Done\. Now these two can't go back to their old seats for a few steps\.$/, "تمام شد. حالا این دو نفر تا چند گام نمی‌توانند به صندلی قبلی خود برگردند."],
    [/^swap (\d) ↔ (\d)$/, "جابه‌جایی $1 ↔ $2"], [/^swap$/, "جابه‌جایی"],
    [/^(.*) \(weight (\d) × 1000\)$/, (m, a, b) => `${tr(a)} (وزن ${b} × ۱۰۰۰)`],
    [/^front \/ back$/, "جلو / عقب"], [/^diagonal$/, "مورب"],
    [/^The other majors don't touch each other, so nothing else is added\.$/, "رشته‌های دیگر با هم تماسی ندارند، پس چیز دیگری اضافه نمی‌شود."],
    [/^seat →$/, "صندلی →"], [/^Ali$/, "علی"], [/^Sara$/, "سارا"], [/^Reza$/, "رضا"], [/^Mina$/, "مینا"], [/^Nima$/, "نیما"], [/^Zahra$/, "زهرا"], [/^Omid$/, "امید"],
    [/^Risk map$/, "نقشهٔ ریسک"], [/^zoom: first 60 steps$/, "بزرگ‌نمایی: ۶۰ گام اول"],
    [/^First 240 moves of that run$/, "۲۴۰ حرکت اول همان اجرا"], [/^improved$/, "بهتر شد"], [/^worse on purpose$/, "عمداً بدتر"], [/^no change in cost$/, "بدون تغییر هزینه"],
    [/^([\d,]+) steps in total\. Local search would only accept the green ones and stop right at the start\.$/, "در مجموع $1 گام. جست‌وجوی محلی فقط سبزها را می‌پذیرفت و همان ابتدا متوقف می‌شد."],
    [/^Before: by student ID$/, "قبل: بر اساس شمارهٔ دانشجویی"], [/^After: Tabu Search$/, "بعد: جست‌وجوی ممنوعه"],
    [/^green: safe$/, "سبز: امن"], [/^yellow: low risk$/, "زرد: ریسک کم"], [/^red: high risk$/, "قرمز: ریسک زیاد"],
    [/^our pick ↓$/, "انتخاب ما ↓"], [/^random$/, "تصادفی"], [/^greedy$/, "حریصانه"], [/^tabu$/, "ممنوعه"],
    [/^Four families$/, "چهار خانواده"], [/^Exact$/, "دقیق"], [/^can prove the optimum\.$/, "می‌تواند بهینه را اثبات کند."],
    [/^Constructive$/, "سازنده"], [/^builds once\.$/, "یک بار می‌سازد."], [/^Local search$/, "جست‌وجوی محلی"],
    [/^improves one layout\.$/, "یک چیدمان را بهتر می‌کند."], [/^Population$/, "جمعیتی"], [/^evolves many\.$/, "چندین چیدمان را تکامل می‌دهد."],
    [/^Layouts$/, "چیدمان‌ها"], [/^([\d,]+) nodes$/, "$1 گره"], [/^at seat (\d+)$/, "در صندلی $1"], [/^proved: impossible$/, "اثبات شد: ناممکن"],
    [/^best ([\d,.]+),$/, "بهترین $1،"], [/^no valid layout$/, "بدون چیدمان معتبر"],
    [/^Every algorithm gets the same class and the same budget\. The race ends when the budget is spent\.$/, "همهٔ الگوریتم‌ها یک کلاس و یک بودجهٔ یکسان می‌گیرند. مسابقه وقتی تمام می‌شود که بودجه مصرف شود."],
    [/^seat (\d+) · ([\d,]+) states$/, "صندلی $1 · $2 حالت"], [/^no hard violations below$/, "زیر این خط، تخلف سخت نیست"],
    [/^out of memory at seat (\d+)$/, "پایان حافظه در صندلی $1"],
    [/^Bar: final cost, log scale\. Shorter is better\. (\d+)M units each\.$/, "میله: هزینهٔ نهایی، مقیاس لگاریتمی. کوتاه‌تر بهتر است. هرکدام $1 میلیون واحد."],
    [/^best cost, mean of 10 classes$/, "بهترین هزینه، میانگین ۱۰ کلاس"], [/^Largest major →$/, "بزرگ‌ترین رشته →"],
    [/^0 = perfect, small numbers = only soft penalties .*$/, "۰ یعنی بی‌نقص؛ عدد کوچک یعنی فقط جریمهٔ نرم (مثلاً ۲ یعنی دو هم‌رشته‌ای با دو صندلی فاصله)؛ ۱۰۰۰ و بیشتر یعنی یک قانون سخت شکسته شده. «۱ تخلف سخت» یعنی یک تخلف سخت باقی مانده. «بهینه» یعنی بهترین حالت ممکن، با اثبات."],
    [/^0 hard ✓$/, "۰ تخلف سخت ✓"],
    // static legends and chips
    [/^Aspiration$/, "معیار تنفس"],
    [/^Best so far \(never goes up\)$/, "بهترینِ تا این لحظه (هرگز بالا نمی‌رود)"],
    [/^Current \(sometimes worse on purpose\)$/, "فعلی (گاهی عمداً بدتر)"],
    [/^Local search: stays put$/, "جست‌وجوی محلی: همان‌جا می‌ماند"],
    [/^Recently visited, now tabu$/, "تازه دیده‌شده، حالا ممنوع"],
    [/^Shake$/, "تکان"],
    [/^Tabu Search: accepts a worse step and climbs out$/, "جست‌وجوی ممنوعه: یک گام بدتر را می‌پذیرد و بیرون می‌آید"],
    [/^term 1: neighbouring classmates \(hard\)$/, "جملهٔ ۱: هم‌رشته‌ای‌های همسایه (سخت)"],
    [/^term 2: flagged students not in front \(hard\)$/, "جملهٔ ۲: دانشجوی سابقه‌دار خارج از ردیف جلو (سخت)"],
    [/^term 3: classmates two seats apart \(soft\)$/, "جملهٔ ۳: هم‌رشته‌ای‌ها با دو صندلی فاصله (نرم)"],
    [/^candidate list$/, "فهرست کاندیدها"],
    [/^cost function and delta$/, "تابع هزینه و تفاضل"],
    [/^data: students and the hall$/, "داده: دانشجوها و سالن"],
    [/^diversification$/, "تنوع‌بخشی"],
    [/^keep the incumbent$/, "نگه داشتن بهترین جواب"],
    [/^short-term memory$/, "حافظهٔ کوتاه‌مدت"],
    [/^starting layouts$/, "چیدمان‌های شروع"],
    [/^tabu \+ aspiration$/, "ممنوعیت + معیار تنفس"],
    [/^the Tabu Search loop$/, "حلقهٔ جست‌وجوی ممنوعه"],
    [/^student$/, "دانشجو"],
    // live hall and demo
    [/^hard violations:\s*$/, "تخلف سخت: "],
    [/^\s*·\s*step\s+([\d,]+)\s*$/, " · گام $1"],
    [/^no hard violations! ·\s*$/, "بدون تخلف سخت! · "],
    [/^\s*steps\s*$/, " گام"],
    [/^Seconds since the Big Bang$/, "ثانیه‌ها از مه‌بانگ تا امروز"],
    [/^Atoms in the universe$/, "اتم‌های کل جهان"],
    [/^Layouts of our hall$/, "چیدمان‌های سالن ما"],
    [/^layout\s*$/, "چیدمان "],
    [/^neighbour\s*$/, "همسایهٔ "],
    [/^\s*of 28$/, " از ۲۸"],
    [/^400 steps without a new record$/, "۴۰۰ گام بدون رکورد جدید"],
    [/^Start: an initial layout$/, "شروع: یک چیدمان اولیه"],
    [/^Find conflicted seats$/, "یافتن صندلی‌های مشکل‌دار"],
    [/^Score every swap with Δ$/, "امتیازدهی به هر جابه‌جایی با Δ"],
    [/^New record\?$/, "رکورد جدید؟"],
    [/^Make the best allowed move$/, "انجام بهترین حرکت مجاز"],
    [/^Update the tabu list$/, "به‌روزرسانی فهرست ممنوعه"],
    [/^Better than best\?$/, "بهتر از بهترین؟"],
    [/^Save as best$/, "ذخیره به‌عنوان بهترین"],
    [/^Shake: 6 swaps$/, "تکان: ۶ جابه‌جایی"],
    [/^Time to stop\?$/, "زمان توقف؟"],
    [/^Return the best$/, "بازگرداندن بهترین"],
    [/^no: next move$/, "خیر: حرکت بعدی"],
    [/^no: next round$/, "خیر: دور بعدی"],
    [/^yes$/, "بله"], [/^no$/, "خیر"], [/^Yes$/, "بله"], [/^No$/, "خیر"],
    [/^same major, pointless$/, "هم‌رشته؛ بی‌فایده"],
    [/^empty for now$/, "فعلاً خالی"],
    [/✗ seat (\d+)/, "✗ صندلی $1"],
    [/^for (\d+) steps?$/, "به مدت $1 گام"],
    [/^Smallest hard violation \(one diagonal pair\)$/, "کوچک‌ترین تخلف سخت (یک جفت مورب)"],
    [/^Every soft violation in the hall, combined$/, "همهٔ تخلف‌های نرم سالن، روی هم"],
    [/^side by side$/, "کنار هم"],
    [/^this time only\s*$/, "این بار فقط "],
    [/^\s*of 80 seats$/, " از ۸۰ صندلی"],
    [/^step ([\d,]+): zero hard violations$/, "گام $1: صفر تخلف سخت"],
    [/^By student ID$/, "بر اساس شمارهٔ دانشجویی"],
    [/^the usual way$/, "روش معمول"],
    [/^Random$/, "تصادفی"],
    [/^a lottery!$/, "مثل قرعه‌کشی!"],
    [/^Greedy$/, "حریصانه"],
    [/^each person takes the cheapest free seat$/, "هر نفر ارزان‌ترین صندلی خالی را برمی‌دارد"],
    [/^Starting layout$/, "چیدمان شروع"],
    [/^Start: by ID$/, "شروع: بر اساس شماره"],
    [/^Start: random$/, "شروع: تصادفی"],
    [/^Start: greedy$/, "شروع: حریصانه"],
    [/^Step$/, "گام"], [/^Hard$/, "سخت"], [/^Soft$/, "نرم"], [/^Cost$/, "هزینه"], [/^Best$/, "بهترین"],
    [/^Cost over time \(log scale\)$/, "هزینه در طول زمان (مقیاس لگاریتمی)"],
    [/^Last 120 moves:\s*$/, "۱۲۰ حرکت آخر: "],
    [/^green$/, "سبز"], [/^\s*better,\s*$/, " بهتر، "], [/^red$/, "قرمز"],
    [/^\s*worse, grey no change$/, " بدتر، خاکستری بدون تغییر"],
    [/^Press Run\. It stops by itself when it has nothing left to gain\.$/, "دکمهٔ اجرا را بزنید. وقتی دیگر چیزی برای بهتر شدن نماند، خودش متوقف می‌شود."],
    [/^Done after ([\d,]+) steps: (.*)\. Best cost ([\d.,]+)\.$/, (m, a, b, c) => `پایان پس از ${a} گام: ${tr(b)}. بهترین هزینه: ${c}.`],
    [/^no allowed move left$/, "حرکت مجازی باقی نماند"],
    [/^a perfect layout \(cost 0\)$/, "یک چیدمان بی‌نقص (هزینهٔ ۰)"],
    [/^no new best for (\d+) steps, with zero hard violations$/, "$1 گام بدون رکورد جدید، با صفر تخلف سخت"],
    [/^the ([\d,]+)-step limit$/, "رسیدن به سقف $1 گام"],
    [/^Running… step ([\d,]+)$/, "در حال اجرا… گام $1"],
    [/^⏸ Pause$/, "⏸ توقف"], [/^↻ Run again$/, "↻ اجرای دوباره"], [/^▶ Run$/, "▶ اجرا"],
    [/^⏭ Step$/, "⏭ یک گام"], [/^Step ▸$/, "یک گام ▸"], [/^New class$/, "کلاس جدید"],
    [/^↻ New class$/, "↻ کلاس جدید"], [/^Heatmap$/, "نقشهٔ ریسک"], [/^Speed$/, "سرعت"], [/^Tenure$/, "Tenure"],
    [/^board · proctor$/, "تخته · مراقب"],
    [/^Tabu Search$/, "جست‌وجوی ممنوعه"],
    [/^no perfect layout exists$/, "چیدمان بی‌نقصی وجود ندارد"],
    [/^share of the largest major$/, "سهم بزرگ‌ترین رشته"],
    [/^hard penalty ÷ 1000$/, "جریمهٔ سخت ÷ ۱۰۰۰"],
    [/^if stuck$/, "اگر گیر کرد"], [/^next step$/, "گام بعد"],
    [/^main loop: every step, up to 6,000 times$/, "حلقهٔ اصلی: هر گام، حداکثر ۶٬۰۰۰ بار"],
    [/^front of the hall:$/, "جلوی سالن:"],
    [/^step$/, "گام"], [/^cost$/, "هزینه"], [/^runs solved$/, "اجراهای حل‌شده"], [/^tenure$/, "tenure"],
    [/^current$/, "فعلی"], [/^best so far$/, "بهترین تا این لحظه"], [/^shake$/, "تکان"], [/^aspiration$/, "معیار تنفس"],
    [/^better$/, "بهتر"], [/^worse$/, "بدتر"], [/^no change$/, "بدون تغییر"],
    [/^before$/, "قبل"], [/^after$/, "بعد"], [/^Before$/, "قبل"], [/^After$/, "بعد"],
    [/^By ID$/, "بر اساس شماره"], [/^After Tabu Search$/, "بعد از جست‌وجوی ممنوعه"],
    // comparison
    [/^Fills seats one by one, level by level\. Keeps the whole frontier in memory; finishing proves the optimum\.$/, "صندلی‌ها را یکی‌یکی و سطح به سطح پر می‌کند. کل مرز جست‌وجو را در حافظه نگه می‌دارد؛ اگر تمام شود، بهینه بودن اثبات می‌شود."],
    [/^Same tree, depth first, backtracking on hard rules and pruning anything costlier than the best \(branch and bound\)\.?$/, "همان درخت، عمق‌اول؛ با شکستن یک قانون سخت برمی‌گردد و هر شاخهٔ گران‌تر از بهترین را هرس می‌کند (شاخه و کران)."],
    [/^Flagged students first, then each student takes the cheapest free seat\. One pass, never undoes a choice\.$/, "اول دانشجویان سابقه‌دار، بعد هر دانشجو ارزان‌ترین صندلی خالی را برمی‌دارد. یک دور، بدون بازگشت از هیچ انتخابی."],
    [/^Hill climbing$/, "تپه‌نوردی"],
    [/^Same swaps and candidate list as TS, but only improving moves\. Restarts from a random layout when stuck\.$/, "همان جابه‌جایی‌ها و فهرست کاندیدهای جست‌وجوی ممنوعه، ولی فقط حرکت‌های بهبوددهنده. وقتی گیر کند، از یک چیدمان تصادفی از نو شروع می‌کند."],
    [/^Simulated annealing$/, "تبرید شبیه‌سازی‌شده"],
    [/^One random swap at a time; a worse one is accepted with probability e\^\(−Δ\/T\), while T cools from 2000 to 0\.3\.$/, "هر بار یک جابه‌جایی تصادفی؛ جابه‌جایی بدتر با احتمال e^(−Δ/T) پذیرفته می‌شود و T از ۲۰۰۰ تا ۰٫۳ سرد می‌شود."],
    [/^Genetic algorithm$/, "الگوریتم ژنتیک"],
    [/^40 layouts; tournament selection, order crossover, swap mutation, 2 elites kept each generation\.$/, "۴۰ چیدمان؛ انتخاب تورنمنتی، ترکیب ترتیبی، جهش جابه‌جایی و حفظ ۲ نخبه در هر نسل."],
    [/^Best allowed swap among conflicted seats, tabu tenure 12 \+ rand\(0\.\.6\), aspiration, a shake after 400 steps\.$/, "بهترین جابه‌جایی مجاز میان صندلی‌های مشکل‌دار، tenure برابر 12 + rand(0..6)، معیار تنفس و یک تکان پس از ۴۰۰ گام."],
    [/^local search$/, "جست‌وجوی محلی"], [/^exact$/, "دقیق"], [/^constructive$/, "سازنده"],
    [/^population$/, "جمعیتی"], [/^memory$/, "حافظه‌دار"], [/^metaheuristic$/, "فراابتکاری"],
    [/^Sim\. annealing$/, "تبرید"], [/^Genetic alg\.$/, "ژنتیک"],
    [/^best\s*$/, "بهترین "], [/^not proven$/, "اثبات‌نشده"],
    [/^optimal, cost ([\d.,]+)$/, "بهینه، هزینهٔ $1"],
    [/^proved impossible$/, "ناممکن (اثبات‌شده)"],
    [/^gave up at ([\d.,]+)M$/, "توقف در $1 میلیون گره"],
    [/^out of memory at depth (\d+)$/, "پایان حافظه در عمق $1"],
    [/^out of memory$/, "پایان حافظه"],
    [/^no valid layout found$/, "چیدمان معتبری پیدا نشد"],
    [/^1 hard$/, "۱ تخلف سخت"],
    [/^Hall$/, "سالن"], [/^Students$/, "دانشجوها"],
    [/^BFS, max 1M states$/, "BFS، حداکثر ۱ میلیون حالت"],
    [/^DFS, max 50M nodes$/, "DFS، حداکثر ۵۰ میلیون گره"],
    [/^DFS work$/, "کار DFS"], [/^Tabu Search cost$/, "هزینهٔ جست‌وجوی ممنوعه"],
    [/^All numbers are the cost f\(x\) in penalty points:$/, "همهٔ اعداد هزینهٔ f(x) بر حسب امتیاز جریمه‌اند:"],
    [/^\s*class finished with zero hard violations\s*$/, " کلاس با صفر تخلف سخت تمام شد   "],
    [/^\s*hard violations left\s*$/, " تخلف سخت باقی ماند   "],
    [/^\s*no complete layout\s*$/, " بدون چیدمان کامل"],
    [/^work units spent \(log scale\)$/, "واحد کار مصرف‌شده (مقیاس لگاریتمی)"],
    [/^Budget: (\d+)M units$/, "بودجه: $1 میلیون واحد"],
    [/^Best cost so far\s*$/, "بهترین هزینه تا این لحظه "], [/^log$/, "لگاریتمی"],
    [/^out of memory, seat (\d+)$/, "پایان حافظه، صندلی $1"],
    [/^searching… seat (\d+) of 80$/, "در حال جست‌وجو… صندلی $1 از ۸۰"],
    [/^best complete layout$/, "بهترین چیدمان کامل"],
    [/^(\d+) hard left$/, "$1 تخلف سخت مانده"],
    [/^Finished:\s*$/, "پایان: "],
    [/^\s*wins with cost ([\d.,]+), then\s*(.*)$/, (m, a, b) => ` با هزینهٔ ${a} اول شد؛ پس از آن ${tr(b)}`],
    [/^(.*) \(([\d.,]+)\) and (.*) \(([\d.,]+)\)\.?$/, (m, a, b, c, d) => `${tr(a)} (${b}) و ${tr(c)} (${d}).`],
    [/^↻ Race again$/, "↻ مسابقهٔ دوباره"],
    [/^Spent ([\d.,]+)M of (\d+)M units each…$/, "هرکدام $1 از $2 میلیون واحد را مصرف کرده‌اند…"],
    [/^▶ Resume$/, "▶ ادامه"], [/^▶ Start race$/, "▶ شروع مسابقه"],
    [/^New class \(seed (\d+)\)\. Press Start\.$/, "کلاس جدید (بذر $1). دکمهٔ شروع را بزنید."],
    [/^solved$/, "حل‌شده"], [/^largest major$/, "بزرگ‌ترین رشته"],
    // footer
    [/^Intro$/, "مقدمه"],
    [/^Part 1 · The problem$/, "بخش ۱ · مسئله"],
    [/^Part 2 · Tabu Search$/, "بخش ۲ · جست‌وجوی ممنوعه"],
    [/^Part 3 · Our hall$/, "بخش ۳ · سالن ما"],
    [/^Part 4 · Comparison$/, "بخش ۴ · مقایسه"],
    [/^Part 5 · Code$/, "بخش ۵ · کد"],
    [/^← Prev$/, "→ قبلی"], [/^Next →$/, "بعدی ←"], [/^Fullscreen \(F\)$/, "تمام‌صفحه (F)"], [/^Again$/, "دوباره"],
  ];
  const FD = "۰۱۲۳۴۵۶۷۸۹";
  const fa = (s) => s.replace(/(\d),(?=\d{3})/g, "$1٬").replace(/(\d)\.(?=\d)/g, "$1٫").replace(/\d/g, (d) => FD[d]);
  function tr(s) {
    const t = s.trim();
    if (!t) return s;
    for (const [re, rep] of R) {
      if (re.test(t)) {
        const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
        const out = t.replace(re, rep);
        return /^\s/.test(out) || /\s$/.test(out) ? out : lead + out + tail;
      }
    }
    return s;
  }
  const SKIP = /^(PRE|CODE|SCRIPT|STYLE|MATH|TEXTAREA|KBD)$/;
  function skip(n) {
    for (let e = n.parentNode; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP.test(e.nodeName.toUpperCase()) || (e.classList && (e.classList.contains("code") || e.classList.contains("mono") || e.classList.contains("ltr")))) return true;
      if (e.namespaceURI === "http://www.w3.org/1998/Math/MathML") return true;
    }
    return false;
  }
  function fix(n) {
    if (n.nodeType !== 3 || skip(n)) return;
    let v = tr(n.nodeValue);
    if (!/[A-Za-z]/.test(v) && /\d/.test(v)) v = fa(v);
    if (v !== n.nodeValue) n.nodeValue = v;
  }
  function walk(root) {
    if (root.nodeType === 3) return fix(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) fix(n);
  }
  const mo = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "characterData") fix(m.target);
      else m.addedNodes.forEach(walk);
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  document.addEventListener("DOMContentLoaded", () => walk(document.body));
  window.__faTr = tr;
})();
