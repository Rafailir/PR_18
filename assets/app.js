'use strict';

const deviceNames = { pc: 'Компьютер', laptop: 'Ноутбук', phone: 'Телефон' };
const workRates = { inspection: 500, cleaning: 1500, screen: 2000 };
const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
});
const commonChecks = {
  power: [
    'Не включается',
    'Проверьте розетку и подключение кабеля питания. Если устройство не реагирует, запишите, горят ли индикаторы.',
  ],
  heat: [
    'Греется или шумит',
    'Начните с охлаждения: поставьте устройство на твёрдую поверхность и проверьте, свободны ли вентиляционные отверстия.',
    'overheat.html',
  ],
  slow: [
    'Тормозит',
    'Запишите, когда начинается замедление: сразу после запуска или после открытия конкретной программы. Это поможет проверить нагрузку и накопитель.',
  ],
};
const symptoms = {
  pc: commonChecks,
  laptop: commonChecks,
  phone: {
    display: [
      'Разбит экран или не работает сенсор',
      'Проверьте, видно ли изображение и реагирует ли сенсор по всей площади. Сообщите, падал ли телефон.',
      'phone.html#checks',
    ],
    battery: [
      'Быстро разряжается',
      'Посмотрите, какие приложения расходуют заряд. Запишите, когда заряд начал уходить быстрее обычного.',
      'phone.html#battery',
    ],
    charging: [
      'Не заряжается',
      'Если телефон сухой, проверьте зарядку с заведомо исправным совместимым кабелем и адаптером. После контакта с водой зарядку не подключайте.',
      'phone.html#charging',
    ],
  },
};

function diagnose(device, symptom) {
  if (!Object.hasOwn(symptoms, device)) return { field: 'device', error: 'Выберите устройство.' };
  const choices = symptoms[device];
  if (!Object.hasOwn(choices, symptom))
    return { field: 'symptom', error: 'Выберите симптом из списка.' };
  const [, message, link] = choices[symptom];
  return { message, link };
}

function estimate(service, rawAmount) {
  if (!Object.hasOwn(workRates, service)) return { field: 'service', error: 'Выберите услугу.' };
  const amount = String(rawAmount).trim();
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(amount)) {
    return {
      field: 'materials',
      error: 'Укажите сумму от 0 до 9 999 999,99 ₽. Можно указать до двух знаков после запятой.',
    };
  }
  const [whole, fraction = ''] = amount.split(/[.,]/);
  const kopecks = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  const work = workRates[service];
  return { work, materials: kopecks / 100, total: (work * 100 + kopecks) / 100 };
}

function previewBooking(device, rawModel, rawSymptom) {
  if (!Object.hasOwn(deviceNames, device))
    return { field: 'device', error: 'Выберите устройство.' };
  const model = rawModel.trim();
  const symptom = rawSymptom.trim();
  if (!model || model.length > 80)
    return { field: 'model', error: 'Укажите модель устройства, до 80 символов.' };
  if (!symptom || symptom.length > 400)
    return { field: 'symptom', error: 'Опишите, что происходит, до 400 символов.' };
  return { summary: [deviceNames[device], model, symptom] };
}

function startMenu() {
  const button = document.querySelector('.menu-button');
  const label = button.querySelector('.menu-label');
  const menu = document.getElementById('main-nav');
  button.hidden = false;
  function setOpen(open) {
    button.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Закрыть' : 'Меню';
    menu.classList.toggle('is-open', open);
  }
  button.addEventListener('click', () => setOpen(button.getAttribute('aria-expanded') === 'false'));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      if (button.getClientRects().length) button.focus();
    }
  });
}

function prepareSymptoms({ device, symptom }) {
  const query = new URLSearchParams(location.search);
  const suggestedDevice = query.get('device');

  function updateOptions() {
    const choices = Object.entries(symptoms[device.value] ?? {});
    symptom.replaceChildren(new Option('Выберите симптом', ''));
    for (const [value, [label]] of choices) symptom.add(new Option(label, value));
    symptom.disabled = choices.length === 0;
  }

  if (Object.hasOwn(symptoms, suggestedDevice)) device.value = suggestedDevice;
  device.addEventListener('change', updateOptions);
  updateOptions();

  const suggestedSymptom = query.get('symptom');
  if (Object.hasOwn(symptoms[device.value] ?? {}, suggestedSymptom)) {
    symptom.value = suggestedSymptom;
  }
}

function getToolResult(tool, fields) {
  switch (tool) {
    case 'diagnostics': {
      const { error, field, message, link } = diagnose(fields.device.value, fields.symptom.value);
      if (error) return { error, field };
      return { title: 'Что проверить сначала', text: message, link };
    }
    case 'prices': {
      const result = estimate(fields.service.value, fields.materials.value);
      if (result.error) return result;
      const { work, materials, total } = result;
      return {
        title: rubles.format(total),
        text: `Работа ${rubles.format(work)} + детали и материалы ${rubles.format(materials)}. Учебный расчёт.`,
      };
    }
    case 'booking': {
      const result = previewBooking(fields.device.value, fields.model.value, fields.symptom.value);
      if (result.error) return result;
      const [device, model, symptom] = result.summary;
      return {
        title: 'Черновик готов',
        text: `${device} · ${model}\n${symptom}\nДанные никуда не отправлены.`,
      };
    }
  }
}

function startTool(form) {
  const tool = form.dataset.tool;
  const fields = form.elements;
  const panel = document.getElementById('result');
  const heading = panel.querySelector('h2');
  const detail = panel.querySelector('.result-detail');
  const initialHeading = heading.textContent;
  const initialText = detail.textContent;
  const error = form.querySelector('.field-error');

  function resetResult() {
    heading.textContent = initialHeading;
    detail.textContent = initialText;
    error.hidden = true;
    form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
  }

  if (tool === 'diagnostics') prepareSymptoms(fields);

  form.addEventListener('input', resetResult);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    resetResult();
    const result = getToolResult(tool, fields);
    if (result.error) {
      error.textContent = result.error;
      error.hidden = false;
      const field = fields.namedItem(result.field);
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      return;
    }

    heading.textContent = result.title;
    detail.textContent = result.text;
    if (result.link) {
      const link = document.createElement('a');
      link.href = result.link;
      link.textContent = result.link.startsWith('overheat')
        ? 'Читать о перегреве'
        : 'Подробнее о проверке телефона';
      detail.append(' ', link);
    }
  });

  form.querySelector('button').type = 'submit';
  form.querySelector('fieldset').disabled = false;
}

if (typeof document !== 'undefined') {
  startMenu();
  document.querySelectorAll('form[data-tool]').forEach(startTool);
}
if (typeof module !== 'undefined') module.exports = { diagnose, estimate, previewBooking };
