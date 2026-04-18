/**
 * 2026年度 税制・社会保険計算エンジン
 */
class TaxCalculator {
    constructor() {
        this.CONSTANTS = {
            BASIC_DEDUCTION: 950000,
            BLUE_RETURN_DEDUCTION: 750000,
            WORKING_STUDENT_DEDUCTION: 270000,
            SOCIAL_INSURANCE_WALL: 1300000,
            DEFAULT_SOCIAL_BURDEN: 400000,
            BUNGEI_MONTHLY_FEE: 25000,
            INVOICE_2WARI_RATE: 0.2,
            INVOICE_70_PERCENT_RATE: 0.7
        };
    }

    calculateSalaryDeduction(salary) {
        if (salary <= 1625000) return 550000;
        if (salary <= 1800000) return salary * 0.4 - 100000;
        if (salary <= 3600000) return salary * 0.3 + 80000;
        if (salary <= 6600000) return salary * 0.2 + 440000;
        if (salary <= 8500000) return salary * 0.1 + 1100000;
        return 1950000;
    }

    calculateIncomeTax(taxableIncome) {
        if (taxableIncome <= 0) return 0;
        let tax = 0;
        if (taxableIncome <= 1950000) tax = taxableIncome * 0.05;
        else if (taxableIncome <= 3300000) tax = taxableIncome * 0.10 - 97500;
        else if (taxableIncome <= 6950000) tax = taxableIncome * 0.20 - 427500;
        else tax = taxableIncome * 0.23 - 636000;
        return Math.floor(tax);
    }

    calculate(inputs) {
        const { sales = 0, expenses = 0, salary = 0, tuition = 0, isBlueReturn = true, isBungei = false, isStudent = false, taxMethod = '2wari', hourlyRate = 0, adminHours = 0 } = inputs;
        const totalExpenses = expenses + tuition;
        const businessIncome = Math.max(0, sales - totalExpenses);
        const salaryDeduction = this.calculateSalaryDeduction(salary);
        const salaryIncome = Math.max(0, salary - salaryDeduction);
        const netIncomeBeforeDeduction = Math.max(0, (sales - totalExpenses) + salaryIncome);
        let deductions = this.CONSTANTS.BASIC_DEDUCTION;
        if (isBlueReturn) deductions += this.CONSTANTS.BLUE_RETURN_DEDUCTION;
        let studentDeductionEligible = false;
        let studentDeductionReason = "";
        if (isStudent) {
            if (businessIncome <= 100000) { deductions += this.CONSTANTS.WORKING_STUDENT_DEDUCTION; studentDeductionEligible = true; }
            else { studentDeductionReason = "給与以外の所得が10万円を超えているため適用不可"; }
        }
        const expectedAnnualIncome = sales + salary;
        const isDependent = expectedAnnualIncome < this.CONSTANTS.SOCIAL_INSURANCE_WALL;
        let socialInsuranceBurden = 0;
        let socialInsuranceWarning = "";
        if (!isDependent) {
            socialInsuranceBurden = isBungei ? (this.CONSTANTS.BUNGEI_MONTHLY_FEE * 12 + 213840) : this.CONSTANTS.DEFAULT_SOCIAL_BURDEN;
            const incomeOverWall = expectedAnnualIncome - this.CONSTANTS.SOCIAL_INSURANCE_WALL;
            const diff = incomeOverWall - socialInsuranceBurden;
            if (diff >= 0) {
                socialInsuranceWarning = `扶養を外れます。壁を越えるには約40万円の負担増を上回る利益が必要です。\n\n✅ 現在、130万円の壁を ${incomeOverWall.toLocaleString()}円 超えています。社会保険料の負担（${socialInsuranceBurden.toLocaleString()}円）をカバーできている状態です！`;
            } else {
                socialInsuranceWarning = `扶養を外れます。壁を越えるには約40万円の負担増を上回る利益が必要です。\n\n⚠️ 現在、130万円の壁を ${incomeOverWall.toLocaleString()}円 超えていますが、社会保険料の負担（${socialInsuranceBurden.toLocaleString()}円）には届いていません。手取りが減る「働き損」のゾーンです（負担額を超えるにはあと ${Math.abs(diff).toLocaleString()}円 の収入が必要です）。`;
            }
        }
        const taxableIncome = Math.max(0, netIncomeBeforeDeduction - deductions);
        const incomeTax = this.calculateIncomeTax(taxableIncome);
        const residentTax = Math.floor(taxableIncome * 0.10);
        
        let consumptionTax = 0;
        const salesTax = sales * 0.1;
        const expensesTax = totalExpenses * 0.1;
        if (taxMethod === '2wari') consumptionTax = Math.floor(salesTax * this.CONSTANTS.INVOICE_2WARI_RATE);
        else if (taxMethod === 'kani') consumptionTax = Math.floor(salesTax * 0.5);
        else if (taxMethod === 'honsoku') consumptionTax = Math.max(0, Math.floor(salesTax - expensesTax));

        const totalTax = incomeTax + residentTax + consumptionTax;
        const softwareCost = (isBlueReturn && (sales > 0 || expenses > 0)) ? 12000 : 0;
        const netTakeHome = (sales + salary) - totalExpenses - socialInsuranceBurden - totalTax - softwareCost;
        return { businessIncome, salaryIncome, totalExpenses, deductions, taxableIncome, incomeTax, residentTax, consumptionTax, socialInsuranceBurden, softwareCost, isDependent, studentDeductionEligible, studentDeductionReason, socialInsuranceWarning, netTakeHome };
    }

    generateComparison(inputs) {
        const scenarios = [
            { name: "個人（扶養内）", isBlueReturn: false, isBungei: false, forceDependent: true },
            { name: "白色申告", isBlueReturn: false, isBungei: false },
            { name: "青色申告", isBlueReturn: true, isBungei: false },
            { name: "青色申告(文美保)", isBlueReturn: true, isBungei: true }
        ];
        return scenarios.map(s => {
            const scenarioInputs = { ...inputs, isBlueReturn: s.isBlueReturn, isBungei: s.isBungei };
            if (s.forceDependent) {
                scenarioInputs.sales = Math.min(inputs.sales, 1290000 - inputs.salary);
                scenarioInputs.taxMethod = 'menzei'; // 扶養内は免税前提
            }
            return { label: s.name, result: this.calculate(scenarioInputs) };
        });
    }
}

const calculator = new TaxCalculator();
let chart = null;

// DOM Elements
const form = document.getElementById('calc-form');
const netTakeHomeEl = document.getElementById('netTakeHome');
const incomeTaxEl = document.getElementById('incomeTax');
const residentTaxEl = document.getElementById('residentTax');
const consumptionTaxEl = document.getElementById('consumptionTax');
const socialBurdenEl = document.getElementById('socialBurden');
const warningBox = document.getElementById('warning-box');

// Tooltip logic
const tooltipOverlay = document.getElementById('tooltip-overlay');
const tooltipTitle = document.getElementById('tooltip-title');
const tooltipContent = document.getElementById('tooltip-content');
const helpTriggers = document.querySelectorAll('.help-trigger');
const closeBtn = document.querySelector('.btn-close');

const TIPS = {
    '事業売上': '1年間の総売上見込みを入力してください。',
    'インボイスとは': `インボイス制度とは、消費税の正確な税額を伝えるための「新しい領収書（適格請求書）」のルールのことです。

【登録のメリットとデメリット】
登録してインボイスを発行できるようになると、取引先（発注元）が消費税の控除を受けられるため、取引の継続や新規契約がスムーズになります。しかし、自分自身に消費税の「納税義務」が発生してしまいます。未登録のままだと納税義務はありませんが、取引先が消費税分を負担することになるため、報酬の減額交渉などを受けるリスクがあります。

【消費税の納め方（選択できる課税方式）】
① 2割特例（※このシミュレーターでの計算方式）
売上で預かった消費税の「2割」だけを納める、免税事業者からインボイス発行事業者になった人向けの特例です。計算が簡単で手取りが多くなります。
【注意】インボイス制度の「3割特例」は、2027年（令和9年）1月1日以降に始まる課税期間から適用されます。現行の「2割特例」が2026年9月末で終了した後の経過措置として、2027年分と2028年分の確定申告（2年間限定）が対象です。個人事業主のみが対象で、事前の届出は不要。

② 簡易課税制度
業種ごとに決まった「みなし仕入率」を使って計算する方式です（例：サービス業なら50%を控除）。経費が少ないフリーランスにとって有利になることが多いです。

③ 本則課税（原則）
「売上で受け取った消費税」から「経費の支払いで払った消費税」を差し引いて、残りを納める基本の方式です。高額な機材を購入した年など、経費の消費税が多い場合はこれが有利になります。`,
    '70%控除とは': '2026年10月からの激変緩和措置。インボイス未登録者からの仕入れも70%分は経費として認めてもらえる。',
    '130万円の壁': '2026年4月からは「契約上の数字」が重要。ただし事業所得がある場合は合算判定に注意。',
    '文美保とは': '芸術・デザイン系の団体に入ると加入できる定額制の健康保険。稼ぐ人ほど一般の国保よりお得。',
    '白か青か': '無料で手軽な「白（弥生）」か、手間はかかるが最大75万引ける「青」かの選択。',
    '勤労学生控除': '芸術大学在学による27万円控除。給与以外の所得が10万円以下の判定ロジックを含みます。',
    '学費の経費化': '芸大の学費を「研修費」として算入した場合のシミュレーションです。'
};

/**
 * フォーマット
 */
function formatCurrency(num) {
    return '¥ ' + Math.floor(num).toLocaleString();
}

/**
 * 計算と更新
 */
function update() {
    const formData = new FormData(form);
    const inputs = {
        sales: Number(document.getElementById('sales').value),
        salary: Number(document.getElementById('salary').value),
        expenses: Number(document.getElementById('expenses').value),
        tuition: Number(document.getElementById('tuition').value),
        isBlueReturn: document.getElementById('isBlueReturn').checked,
        isBungei: document.getElementById('isBungei').checked,
        isStudent: document.getElementById('isStudent').checked,
        taxMethod: document.getElementById('taxMethod').value,
        hourlyRate: Number(document.getElementById('hourlyRate').value) || 0,
        adminHours: Number(document.getElementById('adminHours').value) || 0
    };

    const result = calculator.calculate(inputs);

    // UI更新
    netTakeHomeEl.textContent = formatCurrency(result.netTakeHome);
    incomeTaxEl.textContent = formatCurrency(result.incomeTax);
    residentTaxEl.textContent = formatCurrency(result.residentTax);
    consumptionTaxEl.textContent = formatCurrency(result.consumptionTax);
    socialBurdenEl.textContent = formatCurrency(result.socialInsuranceBurden);

    const taxLabels = {
        'menzei': '消費税 (免税)',
        '2wari': '消費税 (2割特例)',
        'kani': '消費税 (簡易課税)',
        'honsoku': '消費税 (本則課税)'
    };
    const taxLabelTextEl = document.getElementById('taxLabelText');
    if (taxLabelTextEl) taxLabelTextEl.textContent = taxLabels[inputs.taxMethod];

    // 警告表示
    if (result.socialInsuranceWarning) {
        warningBox.textContent = result.socialInsuranceWarning;
        warningBox.classList.remove('hidden');
    } else {
        warningBox.classList.add('hidden');
    }

    // 勤労学生控除不可の場合の警告
    const existingStudentWarn = document.getElementById('student-warn');
    if (existingStudentWarn) existingStudentWarn.remove();

    if (inputs.isStudent && !result.studentDeductionEligible) {
        const studentWarn = document.createElement('div');
        studentWarn.id = 'student-warn';
        studentWarn.className = 'warning-box';
        studentWarn.style.marginTop = '8px';
        studentWarn.textContent = result.studentDeductionReason;
        warningBox.parentNode.insertBefore(studentWarn, warningBox.nextSibling);
    }

    updateChart(inputs);
}

/**
 * グラフ更新
 */
function updateChart(inputs) {
    const comparisons = calculator.generateComparison(inputs);
    const labels = comparisons.map(c => c.label);
    const data = comparisons.map(c => c.result.netTakeHome);

    if (chart) {
        chart.data.labels = labels;
        chart.data.datasets[0].data = data;
        chart.update();
    } else {
        const ctx = document.getElementById('comparisonChart').getContext('2d');
        chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: '年間手取り額 (円)',
                    data: data,
                    backgroundColor: [
                        'rgba(107, 114, 128, 0.3)',  /* Gray for dependent */
                        'rgba(209, 213, 219, 0.6)',  /* Lighter gray for white return */
                        'rgba(251, 207, 232, 0.8)',  /* Pale pink for blue return */
                        'rgba(244, 114, 182, 0.8)'   /* Darker pink for bungei */
                    ],
                    borderColor: [
                        '#6b7280',
                        '#9ca3af',
                        '#f9a8d4',
                        '#f472b6'
                    ],
                    borderWidth: 2,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { color: '#6b7280' },
                        grid: { color: 'rgba(0, 0, 0, 0.05)' }
                    },
                    x: {
                        ticks: { color: '#6b7280' },
                        grid: { display: false }
                    }
                },
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }
}

// Events
form.addEventListener('input', update);
form.addEventListener('change', update);

helpTriggers.forEach(trigger => {
    trigger.addEventListener('click', () => {
        const key = trigger.getAttribute('data-tip-key') || trigger.parentElement.textContent.replace(' ?', '').trim();
        tooltipTitle.textContent = key;
        tooltipContent.textContent = TIPS[key] || '詳細な情報を準備中です。';
        tooltipOverlay.classList.remove('hidden');
    });
});

closeBtn.addEventListener('click', () => {
    tooltipOverlay.classList.add('hidden');
});

tooltipOverlay.addEventListener('click', (e) => {
    if (e.target === tooltipOverlay) tooltipOverlay.classList.add('hidden');
});

// Initial run
update();
