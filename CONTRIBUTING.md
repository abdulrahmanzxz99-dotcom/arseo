# المساهمة / Contributing

## إضافة فحص

1. أنشئ ملفًا باسم `src/checks/<id>.js` واتبع نمط [فحص إعداد العرض](src/checks/meta-viewport.js). صدّر تعريفًا يتضمن `id` و`weight` ودالة `run(context)`.
2. استخدم `result()` من `src/checks/result.js` لإرجاع الحالة والتفاصيل ورسالة واضحة باللغتين بصيغة `{ ar, en }`. وضّح الإجراء المطلوب عند التحذير أو الإخفاق.
3. سجّل الفحص في `src/audit.js`، وأضف معرّفه إلى `index.d.ts` ووثّقه في ملفي README.
4. أضف اختبارات للحالات المدعومة والحدود العددية في `test/`، واستخدم ملفات HTML محلية أو دالة جلب بديلة دون اتصال بالشبكة. شغّل `npm test`.

## Adding a check

1. Create `src/checks/<id>.js` using [the viewport check](src/checks/meta-viewport.js) as a model. Export a definition with `id`, `weight`, and `run(context)`.
2. Use `result()` from `src/checks/result.js` to return a status, details, and a clear `{ ar, en }` message. Explain the fix for warnings and failures.
3. Register the check in `src/audit.js`, add its ID to `index.d.ts`, and document it in both READMEs.
4. Add tests for supported cases and thresholds in `test/` using local HTML fixtures or injected fetch responses. Run `npm test`.
