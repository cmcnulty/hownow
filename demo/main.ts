import HowNow, { type CalcStep } from '../src/index.js';

HowNow.setDebugMode(true);

type Lang = 'en' | 'es';

// The explanations are translation keys, so the same steps read in any language
const translations: Record<Lang, Record<string, string>> = {
    en: {
        'pay.gross': 'Divide the {{input}} salary by {{value}} paychecks a year: {{result}} per paycheck',
        'pay.retirementYear': '{{percent}}% of {{input}} goes to retirement each year: {{result}}',
        'pay.retirementPeriod': 'Spread over {{value}} paychecks: {{result}} per paycheck',
        'pay.taxable': 'Subtract the retirement contribution from {{input}}: {{result}} is taxed',
        'pay.net': 'Withhold {{rate}}% tax from {{input}}: {{result}}',
        'pay.round': 'Round to the cent: {{result}}',
    },
    es: {
        'pay.gross': 'Dividir el salario de {{input}} entre {{value}} pagos al año: {{result}} por pago',
        'pay.retirementYear': 'El {{percent}} % de {{input}} va al retiro cada año: {{result}}',
        'pay.retirementPeriod': 'Repartido en {{value}} pagos: {{result}} por pago',
        'pay.taxable': 'Restar la contribución al retiro de {{input}}: se gravan {{result}}',
        'pay.net': 'Retener el {{rate}} % de impuestos de {{input}}: {{result}}',
        'pay.round': 'Redondear al centavo: {{result}}',
    },
};

const form = document.querySelector<HTMLFormElement>('#inputs')!;
const $ = (id: string) => document.getElementById(id)!;
$('version').textContent = `v${__VERSION__}`;

function calculate(salary: number, periods: number, retirementPercent: number, taxPercent: number) {
    const gross = new HowNow(salary).as('pay.gross').div(periods);
    const retirement = new HowNow(salary)
        .as('pay.retirementYear', { percent: retirementPercent })
        .multiply(retirementPercent / 100)
        .as('pay.retirementPeriod')
        .div(periods);
    return gross
        .as('pay.taxable')
        .sub(retirement)
        .as('pay.net', { rate: taxPercent })
        .multiply(1 - taxPercent / 100)
        .as('pay.round')
        .round(2);
}

const code = `import HowNow from 'hownow';

HowNow.setDebugMode(true);

const gross = new HowNow(salary).as('pay.gross').div(periods);
const retirement = new HowNow(salary)
    .as('pay.retirementYear', { percent: retirementPercent })
    .multiply(retirementPercent / 100)
    .as('pay.retirementPeriod')
    .div(periods);
const net = gross
    .as('pay.taxable')
    .sub(retirement) // a HowNow operand: its steps nest under this one
    .as('pay.net', { rate: taxPercent })
    .multiply(1 - taxPercent / 100)
    .as('pay.round')
    .round(2);

net.getSteps();      // the steps in order, as a list
net.toDisplayTree(); // the same steps, with retirement's nested`;

function explain(step: CalcStep, lang: Lang): string {
    const money = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'es-US', { style: 'currency', currency: 'USD' });
    const number = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'es-US');
    const template = translations[lang][step.tokenKey] ?? step.tokenKey;
    return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
        const value = step.interpolation?.[key];
        if (typeof value !== 'number') return String(value ?? '');
        return key === 'input' || key === 'result' ? money.format(value) : number.format(value);
    });
}

function list(steps: CalcStep[], lang: Lang): string {
    return steps
        .map((step) => {
            const nested = step.operandSteps ? `<ol>${list(step.operandSteps, lang)}</ol>` : '';
            return `<li><span>${escape(explain(step, lang))}</span><code>${step.tokenKey}</code>${nested}</li>`;
        })
        .join('');
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function render() {
    const data = new FormData(form);
    const num = (name: string) => Math.max(0, Number(data.get(name)) || 0);
    const lang = data.get('lang') as Lang;
    const tree = data.get('view') === 'tree';

    const net = calculate(num('salary'), num('periods') || 1, num('retirement'), num('tax'));
    const steps = tree ? net.toDisplayTree().steps : net.getSteps();

    $('net').textContent = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'es-US', {
        style: 'currency',
        currency: 'USD',
    }).format(net.valueOf());
    $('steps').innerHTML = list(steps, lang);
    $('steps').classList.toggle('tree', tree);
    $('code').textContent = code;
    $('raw').textContent = JSON.stringify(
        steps,
        (key, value) => (key === 'metadata' && value === undefined ? undefined : value),
        2,
    );
}

form.addEventListener('input', render);
render();
