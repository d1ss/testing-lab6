# Лабораторная работа № 6 · Вариант 3

**Багдасарян Давид Севакович** · МТУСИ · Тестирование программных продуктов

[Отдельный отчёт в PDF](./report.pdf)

## Запуски GitHub Actions

| Этап | Коммит | GitHub Actions | Passed / Failed / Skipped |
| --- | --- | --- | --- |
| А. Исходная проверка | [`db3ef6c`](https://github.com/d1ss/testing-lab6/commit/db3ef6c599f7c07a2b355713972e562ab0aaf300) | [Открыть запуск](https://github.com/d1ss/testing-lab6/actions/runs/50918100144) | 1 / 5 / 0 |
| Б. Учебная ошибка | [`98ad7fa`](https://github.com/d1ss/testing-lab6/commit/98ad7fa96a95135975bf79ed6ec7604fd0ee8195) | [Открыть запуск](https://github.com/d1ss/testing-lab6/actions/runs/50918707048) | 0 / 6 / 0 |
| В. Возврат ожидания | [`6c3ca2a`](https://github.com/d1ss/testing-lab6/commit/6c3ca2a75505fd841d98124a9bdc2fe613de6d84) | [Открыть запуск](https://github.com/d1ss/testing-lab6/actions/runs/50919385688) | 1 / 5 / 0 |

В Б на шаге «Заголовок каталога» тест T01 ожидал «Учебная ошибка» вместо «Каталог». После отмены изменения в В тест снова прошёл. В T03 при стоимости товаров 2 000 ₽ ввод STUDENT10 не изменил итог 2 300 ₽, хотя с учётом скидки и доставки должно получиться 2 100 ₽.

## Локальный запуск

Node.js 24, npm 11, Playwright 1.56.1, Chromium. Используется [учебный магазин](https://testing.mtuci.tech). Задайте в окружении STUDENT_NAME и STUDENT_GROUP для своего учебного пространства. Не сохраняйте их в коде.

**Перед запуском сохраните результаты предыдущих работ.** Каждый тест сбрасывает корзину, историю заказов и остатки в выбранном пространстве. T05 и T06 создают учебные покупки. Не запускайте тесты локально одновременно с Actions.

```sh
npm ci
npx playwright install chromium
npx playwright test --project=chromium --list
npx playwright test --project=chromium
npx playwright show-report playwright-report
```

Отдельная проверка — `npx playwright test -g "T03 "`. Локальные результаты хранятся в junit.xml, playwright-report и test-results. Команда `npx playwright show-trace путь/к/trace.zip` открывает трассировку. Не публикуйте эти файлы.

## Автоматический запуск

При push [workflow](.github/workflows/playwright.yml) запускает два задания в образе `mcr.microsoft.com/playwright:v1.56.1-noble`. В каждом выполняется npm ci. Для e2e задайте секреты репозитория STUDENT_NAME и STUDENT_GROUP.

- **collect** печатает версии, проверяет наличие T01–T06 по одному разу и загружает tests-list.txt в артефакт tests-list на семь дней.
- **e2e** ждёт collect, запускает Chromium с одним рабочим процессом без повторов. Результаты видны в журнале шага Playwright. В T03 напечатаны суммы до и после ввода кода. Ненулевой код выхода сохраняет статус ошибки.
