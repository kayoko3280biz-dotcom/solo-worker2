/**
 * 2026年度 税制・社会保険計算エンジン「RoadToSoleProprietor Engine」
 * @version 1.0.0
 * @author Antigravity
 */

export class TaxCalculator {
    constructor() {
        // 定数定義 (2026年度版)
        this.CONSTANTS = {
            BASIC_DEDUCTION: 950000,          // 基礎控除
            BLUE_RETURN_DEDUCTION: 750000,    // 青色申告特別控除 (最大)
            WORKING_STUDENT_DEDUCTION: 270000, // 勤労学生控除
            SOCIAL_INSURANCE_WALL: 1300000,    // 130万円の壁
            DEFAULT_SOCIAL_BURDEN: 400000,     // 国民年金+国保の標準額
            BUNGEI_MONTHLY_FEE: 25000,         // 文美保月額
            INVOICE_2WARI_RATE: 0.2,           // 2割特例
            INVOICE_70_PERCENT_RATE: 0.7       // 70%控除経過措置
        };
    }

    /**
     * 給与所得控除の計算 (2026年想定)
     * @param {number} salary 給与収入
     * @returns {number} 控除額
     */
    calculateSalaryDeduction(salary) {
        if (salary <= 1625000) return 550000;
        if (salary <= 1800000) return salary * 0.4 - 100000;
        if (salary <= 3600000) return salary * 0.3 + 80000;
        if (salary <= 6600000) return salary * 0.2 + 440000;
        if (salary <= 8500000) return salary * 0.1 + 1100000;
        return 1950000; // 上限
    }

    /**
     * 所得税の計算 (簡易版)
     * @param {number} taxableIncome 課税所得
     * @returns {number} 所得税額
     */
    calculateIncomeTax(taxableIncome) {
        if (taxableIncome <= 0) return 0;
        let tax = 0;
        if (taxableIncome <= 1950000) {
            tax = taxableIncome * 0.05;
        } else if (taxableIncome <= 3300000) {
            tax = taxableIncome * 0.10 - 97500;
        } else if (taxableIncome <= 6950000) {
            tax = taxableIncome * 0.20 - 427500;
        } else {
            tax = taxableIncome * 0.23 - 636000;
        }
        return Math.floor(tax);
    }

    /**
     * メイン計算ロジック
     * @param {Object} inputs 入力データ
     * @returns {Object} 計算結果
     */
    calculate(inputs) {
        const {
            sales = 0,             // 売上
            expenses = 0,          // 経費 (学費除く)
            salary = 0,            // 給与年収
            tuition = 0,           // 芸術大学学費 (研修費)
            isBlueReturn = true,   // 青色申告か
            isBungei = false,      // 文美保か
            isStudent = false,     // 勤労学生か
            taxMethod = '2wari',   // 課税方式
            hourlyRate = 0,        // 時給設定
            adminHours = 0         // 月間事務時間
        } = inputs;

        // 1. 事業所得の計算
        const totalExpenses = expenses + tuition;
        const businessIncome = Math.max(0, sales - totalExpenses);
        
        // 2. 給与所得の計算
        const salaryDeduction = this.calculateSalaryDeduction(salary);
        const salaryIncome = Math.max(0, salary - salaryDeduction);

        // 3. 損益通算 (事業赤字の場合、給与所得から引く)
        const netIncomeBeforeDeduction = Math.max(0, (sales - totalExpenses) + salaryIncome);

        // 4. 控除の判定
        let deductions = this.CONSTANTS.BASIC_DEDUCTION;
        
        // 青色申告控除
        if (isBlueReturn) {
            deductions += this.CONSTANTS.BLUE_RETURN_DEDUCTION;
        }

        // 勤労学生控除判定 (給与以外の所得10万円以下)
        let studentDeductionEligible = false;
        let studentDeductionReason = "";
        if (isStudent) {
            if (businessIncome <= 100000) {
                deductions += this.CONSTANTS.WORKING_STUDENT_DEDUCTION;
                studentDeductionEligible = true;
            } else {
                studentDeductionReason = "給与以外の所得が10万円を超えているため適用不可";
            }
        }

        // 5. 社会保険判定 (130万円の壁 - 長野県2026見込みベース)
        const expectedAnnualIncome = sales + salary; // 簡易的に売上+給与で判定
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

        // 6. 税金計算
        const taxableIncome = Math.max(0, netIncomeBeforeDeduction - deductions);
        const incomeTax = this.calculateIncomeTax(taxableIncome);
        const residentTax = Math.floor(taxableIncome * 0.10); // 住民税一律10%

        // 7. 消費税 (選択された課税方式)
        let consumptionTax = 0;
        const salesTax = sales * 0.1;
        const expensesTax = totalExpenses * 0.1; // 簡易的に経費全額を課税仕入と仮定

        if (taxMethod === '2wari') {
            consumptionTax = Math.floor(salesTax * this.CONSTANTS.INVOICE_2WARI_RATE);
        } else if (taxMethod === 'kani') {
            consumptionTax = Math.floor(salesTax * 0.5); // みなし仕入率50% (サービス業想定)
        } else if (taxMethod === 'honsoku') {
            consumptionTax = Math.max(0, Math.floor(salesTax - expensesTax));
        }

        // 8. 手取り額の計算
        const totalTax = incomeTax + residentTax + consumptionTax;
        const netTakeHome = (sales + salary) - totalExpenses - socialInsuranceBurden - totalTax;

        // 9. 事務負担の換算
        const adminCost = hourlyRate * adminHours * 12;

        return {
            businessIncome,
            salaryIncome,
            totalExpenses,
            deductions,
            taxableIncome,
            incomeTax,
            residentTax,
            consumptionTax,
            socialInsuranceBurden,
            isDependent,
            studentDeductionEligible,
            studentDeductionReason,
            socialInsuranceWarning,
            netTakeHome,
            adminCost,
            details: {
                totalTax,
                isBlueReturn,
                isBungei
            }
        };
    }

    /**
     * 比較用データ生成
     */
    generateComparison(inputs) {
        const scenarios = [
            { name: "扶養内", isBlueReturn: false, isBungei: false, forceDependent: true },
            { name: "白色申告", isBlueReturn: false, isBungei: false },
            { name: "青色(通常)", isBlueReturn: true, isBungei: false },
            { name: "青色(文美保)", isBlueReturn: true, isBungei: true }
        ];

        return scenarios.map(s => {
            const scenarioInputs = { ...inputs, isBlueReturn: s.isBlueReturn, isBungei: s.isBungei };
            if (s.forceDependent) {
                // 扶養内シナリオは売上を調整してシミュレート
                scenarioInputs.sales = Math.min(inputs.sales, 1290000 - inputs.salary);
            }
            return {
                label: s.name,
                result: this.calculate(scenarioInputs)
            };
        });
    }
}
