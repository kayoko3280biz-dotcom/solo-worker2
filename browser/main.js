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
            INVOICE_3WARI_RATE: 0.3,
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
        const { sales = 0, expenses = 0, salary = 0, tuition = 0, isBlueReturn = true, isBungei = false, isStudent = false, hourlyRate = 1000, adminHours = 10 } = inputs;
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
            socialInsuranceWarning = "扶養を外れます。壁を越えるには約40万円の負担増を上回る利益が必要です。";
        }
        const taxableIncome = Math.max(0, netIncomeBeforeDeduction - deductions);
        const incomeTax = this.calculateIncomeTax(taxableIncome);
        const residentTax = Math.floor(taxableIncome * 0.10);
        const consumptionTax = Math.floor(sales * 0.1 * this.CONSTANTS.INVOICE_3WARI_RATE);
        const totalTax = incomeTax + residentTax + consumptionTax;
        const netTakeHome = (sales + salary) - totalExpenses - socialInsuranceBurden - totalTax;
        return { businessIncome, salaryIncome, totalExpenses, deductions, taxableIncome, incomeTax, residentTax, consumptionTax, socialInsuranceBurden, isDependent, studentDeductionEligible, studentDeductionReason, socialInsuranceWarning, netTakeHome };
    }

    generateComparison(inputs) {
        const scenarios = [
            { name: "扶養内", isBlueReturn: false, isBungei: false, forceDependent: true },
            { name: "白色申告", isBlueReturn: false, isBungei: false },
            { name: "青色(通常)", isBlueReturn: true, isBungei: false },
            { name: "青色(文美保)", isBlueReturn: true, isBungei: true }
        ];
        return scenarios.map(s => {
            const scenarioInputs = { ...inputs, isBlueReturn: s.isBlueReturn, isBungei: s.isBungei };
            if (s.forceDependent) scenarioInputs.sales = Math.min(inputs.sales, 1290000 - inputs.salary);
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
    '事業売上 (年額)': '1年間の総売上（税込）の見込みです。2026年10月以降はインボイス制度により、免税事業者であっても取引先から値下げを打診される可能性があります。',
    '給与収入 (パート・他)': '会社員やパート・アルバイトとしての額面年収です。事業所得と損益通算が可能です。',
    '事業経費': '家賃、光熱費、消耗品、旅費交通費など。2026年からは領収書のデジタル保存が推奨されます。',
    '芸大等の学費 (研修費)': 'スキルアップに直接必要な学費は「研修費」として全額経費計上可能です。これにより大幅な節税が見込めるケースがあります。',
    '文美保 (定額2.5万)': '文芸美術国民健康保険組合。所得に関わらず月額が一定（約2.5万円）のため、高所得のクリエイターにとって非常に有利です。',
    '勤労学生控除': '学生でありながら働く場合に適用されます。ただし「給与以外の所得が10万円以下」という厳しい制限があるため自動判定します。',
    '消費税 (3割特例)': 'インボイス制度導入後の激変緩和措置。売上にかかる消費税の3割を納めるだけで済む制度で、事務負担も大幅に軽減されます。'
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
        hourlyRate: Number(document.getElementById('hourlyRate').value),
        adminHours: Number(document.getElementById('adminHours').value)
    };

    const result = calculator.calculate(inputs);

    // UI更新
    netTakeHomeEl.textContent = formatCurrency(result.netTakeHome);
    incomeTaxEl.textContent = formatCurrency(result.incomeTax);
    residentTaxEl.textContent = formatCurrency(result.residentTax);
    consumptionTaxEl.textContent = formatCurrency(result.consumptionTax);
    socialBurdenEl.textContent = formatCurrency(result.socialBurden);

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
                        'rgba(148, 163, 184, 0.5)',
                        'rgba(244, 63, 94, 0.5)',
                        'rgba(251, 191, 36, 0.5)',
                        'rgba(16, 185, 129, 0.8)'
                    ],
                    borderColor: [
                        '#94a3b8',
                        '#f43f5e',
                        '#fbbf24',
                        '#10b981'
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
                        ticks: { color: '#94a3b8' },
                        grid: { color: 'rgba(255, 255, 255, 0.05)' }
                    },
                    x: {
                        ticks: { color: '#94a3b8' },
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

helpTriggers.forEach(trigger => {
    trigger.addEventListener('click', () => {
        const label = trigger.parentElement.textContent.replace(' ?', '').trim();
        tooltipTitle.textContent = label;
        tooltipContent.textContent = TIPS[label] || '詳細な情報を準備中です。';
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
