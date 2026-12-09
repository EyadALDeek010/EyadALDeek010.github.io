/* Signal POS — Arabic / English language support.
   The app is written in English; when Arabic is selected, every piece of text that reaches the page
   (views, dialogs, toasts, receipts, charts, attributes) is translated on insertion:
   exact phrases first, then sentence patterns with {0}-style placeholders, then compound
   "A · B" / "A — B" / "Label: value" strings part by part. Data (product names, IMEIs, numbers) is left as is.
   The page switches to right-to-left, dates use Arabic month and day names, and JD amounts show as د.أ. */
(() => {
  'use strict';
  const PREF = Kit.store('signal-pos-pref');
  const nav = (navigator.language || '').toLowerCase();
  const lang = PREF.get('lang', nav.startsWith('ar') ? 'ar' : 'en');
  const AR = lang === 'ar';

  /* ---------- exact phrases ---------- */
  const D = {
    // navigation & shell
    'Dashboard': 'لوحة التحكم', 'Register': 'نقطة البيع', 'Sales': 'المبيعات', 'Repairs': 'الصيانة', 'Customers': 'العملاء', 'Products': 'المنتجات',
    'Stock control': 'إدارة المخزون', 'Purchasing': 'المشتريات', 'Reports': 'التقارير', 'Cash & shifts': 'الصندوق والورديات', 'Settings': 'الإعدادات',
    'Reset demo': 'إعادة البيانات التجريبية', 'Toggle dark mode': 'تبديل الوضع الداكن', 'Signal POS': 'Signal POS', 'Main': 'الرئيسية',
    'Command palette': 'لوحة الأوامر', 'Command palette (Ctrl+K)': 'لوحة الأوامر (Ctrl+K)', 'Lock register': 'قفل نقطة البيع', 'Close': 'إغلاق',
    'Data is saved only in this browser.': 'تُحفظ البيانات في هذا المتصفح فقط.', 'Designed & built by': 'تصميم وتطوير', 'Eyad Al-Deek': 'إياد الديك',
    'This app needs JavaScript enabled.': 'يتطلب هذا التطبيق تفعيل JavaScript.',
    // people (demo staff)
    'Eyad': 'إياد', 'Rami': 'رامي', 'Lina': 'لينا', 'Omar': 'عمر',
    'Owner': 'المالك', 'Manager': 'المدير', 'Cashier': 'الكاشير',
    // lock screen
    'Who is on the till?': 'من على الكاشير؟', '← Switch user': '→ تبديل المستخدم', 'Wrong PIN — try again.': 'رمز خاطئ — حاول مرة أخرى.',
    'enter your PIN': 'أدخل رمزك السري', 'Signal POS · point of sale for phone shops': 'Signal POS · نظام نقاط بيع لمحلات الهواتف',
    'Demo PINs — Eyad (owner)': 'الرموز التجريبية — إياد (المالك)', 'Rami (manager)': 'رامي (المدير)', '(cashiers)': '(كاشير)', 'Lina': 'لينا',
    'Delete digit': 'حذف رقم', 'Enter': 'إدخال',
    'Local demo': 'نسخة تجريبية محلية', 'Local demo — data stays in this browser.': 'نسخة تجريبية محلية — تبقى البيانات في هذا المتصفح.',
    'Join a cloud shop': 'الانضمام إلى متجر سحابي', 'Cloud shop': 'متجر سحابي',
    // common actions
    'Save': 'حفظ', 'Cancel': 'إلغاء', 'Delete': 'حذف', 'Edit': 'تعديل', 'Add': 'إضافة', 'Apply': 'تطبيق', 'Confirm': 'تأكيد', 'Print': 'طباعة',
    'Clear': 'مسح', 'Hold': 'تعليق', 'Resume': 'استئناف', 'Discard': 'تجاهل', 'Restore': 'استعادة', 'Restore…': 'استعادة…', 'Reset': 'إعادة ضبط',
    'Create': 'إنشاء', 'Record': 'تسجيل', 'Compare': 'مقارنة', 'Join': 'انضمام', 'Look up': 'بحث', 'Archive': 'أرشفة', 'Label': 'ملصق',
    'Save changes': 'حفظ التغييرات', 'Yes': 'نعم', 'No': 'لا', 'None': 'لا يوجد', 'Other': 'أخرى', 'Exact': 'المبلغ بالضبط', 'Open': 'مفتوح',
    'Export CSV': 'تصدير CSV', 'CSV': 'CSV', 'Increase': 'زيادة', 'Decrease': 'إنقاص', 'Show closed': 'عرض المغلقة', 'Hide closed': 'إخفاء المغلقة',
    'Nothing to show yet.': 'لا يوجد شيء لعرضه بعد.', 'No results.': 'لا توجد نتائج.', '— choose —': '— اختر —', '— none —': '— لا يوجد —',
    'Search everything': 'البحث في كل شيء', 'Keyboard shortcuts': 'اختصارات لوحة المفاتيح',
    // categories, payments, statuses
    'Phones': 'هواتف', 'Tablets': 'أجهزة لوحية', 'Wearables': 'أجهزة قابلة للارتداء', 'Audio': 'صوتيات', 'Accessories': 'إكسسوارات', 'Repair parts': 'قطع صيانة',
    'SIM & top-up': 'شرائح وبطاقات شحن', 'Services': 'خدمات', 'All': 'الكل', 'All categories': 'كل الفئات',
    'Cash': 'نقدًا', 'Card': 'بطاقة', 'CliQ': 'كليك', 'Store credit': 'رصيد المتجر', 'Loyalty points': 'نقاط الولاء', 'Trade-in': 'استبدال جهاز', 'Repair deposit': 'عربون صيانة',
    'Received': 'مستلم', 'Diagnosing': 'قيد الفحص', 'Waiting for parts': 'بانتظار القطع', 'In repair': 'قيد الإصلاح', 'Ready for pickup': 'جاهز للاستلام', 'Collected': 'تم التسليم', 'Cancelled': 'ملغى',
    'In stock': 'في المخزون', 'Sold': 'مباع', 'Defective': 'معطوب', 'Missing': 'مفقود', 'Returned to supplier': 'مُرجع للمورّد',
    'Opening stock': 'رصيد افتتاحي', 'Sale': 'بيع', 'Customer return': 'إرجاع من عميل', 'PO received': 'استلام أمر شراء', 'Adjustment': 'تسوية', 'Stock count': 'جرد',
    'Bought from customer': 'شراء من عميل', 'Used in repair': 'استُخدم في صيانة', 'Returned from repair': 'أُرجع من الصيانة', 'Unit status change': 'تغيير حالة القطعة',
    'opening': 'رصيد افتتاحي', 'po': 'أمر شراء', 'trade-in': 'استبدال', 'buy-in': 'شراء من عميل', 'adjust': 'تسوية',
    'Draft': 'مسودة', 'Ordered': 'تم الطلب', 'Part received': 'استلام جزئي', 'Paid': 'مدفوع', 'Part refund': 'استرداد جزئي', 'Refunded': 'مسترد',
    'Completed': 'مكتمل', 'Partly refunded': 'مسترد جزئيًا', 'Active': 'نشط', 'Disabled': 'معطّل', 'Closed': 'مغلق', 'Service': 'خدمة', 'Out of stock': 'نفد من المخزون',
    'Used': 'مستعمل', 'Refurb': 'مجدد', 'Refurbished': 'مجدد', 'New': 'جديد', 'new': 'جديد', 'used': 'مستعمل', 'refurb': 'مجدد', 'Out': 'نفد', 'late': 'متأخر', 'low': 'منخفض',
    'Give a discount above the cashier limit': 'منح خصم يتجاوز حد الكاشير', 'Override a selling price': 'تعديل سعر البيع', 'Process a refund or return': 'تنفيذ استرداد أو إرجاع',
    'View cost and profit': 'عرض التكلفة والربح', 'Change inventory': 'تعديل المخزون', 'Manage purchasing': 'إدارة المشتريات', 'Open reports': 'فتح التقارير',
    'Adjust store credit': 'تعديل رصيد المتجر', 'Buy a used device': 'شراء جهاز مستعمل', 'Back up or restore data': 'النسخ الاحتياطي والاستعادة', 'Change settings': 'تغيير الإعدادات', 'Manage staff': 'إدارة الموظفين',
    // shift pill
    'Shift open': 'الوردية مفتوحة', 'No shift open': 'لا توجد وردية مفتوحة',
    // dashboard
    'Good morning': 'صباح الخير', 'Good afternoon': 'مساء الخير', 'Good evening': 'مساء الخير', 'New repair': 'صيانة جديدة', 'Open register': 'فتح نقطة البيع',
    "Today's revenue": 'إيرادات اليوم', 'vs same time yesterday': 'مقارنة بالوقت نفسه أمس', 'Gross profit today': 'إجمالي الربح اليوم', 'Items sold today': 'القطع المباعة اليوم', 'vs yesterday': 'مقارنة بالأمس',
    'Transactions': 'المعاملات', 'Phones sold today': 'الهواتف المباعة اليوم', 'Last 14 days': 'آخر 14 يومًا', 'Revenue': 'الإيرادات', 'Gross profit': 'إجمالي الربح',
    'Smart insights': 'تحليلات ذكية', 'Updated live': 'تحديث مباشر', 'Low stock': 'مخزون منخفض', 'All products →': '← كل المنتجات', 'Top sellers · 7 days': 'الأكثر مبيعًا · 7 أيام',
    'Payment mix · 7 days': 'طرق الدفع · 7 أيام', 'Repairs in progress': 'صيانة قيد التنفيذ', 'Repair board →': '← لوحة الصيانة', 'Recent sales': 'أحدث المبيعات', 'All sales →': '← كل المبيعات',
    'Everything is above its reorder level.': 'كل الأصناف أعلى من حد إعادة الطلب.', 'No open repairs.': 'لا توجد صيانة مفتوحة.', 'Smart reorder': 'إعادة الطلب الذكية', 'Smart reorder →': '← إعادة الطلب الذكية', 'Repairs →': '← الصيانة',
    'The register now suggests add-ons whenever a phone is in the cart.': 'تقترح نقطة البيع الآن ملحقات كلما كان في السلة هاتف.', 'Great attach rate — keep it up.': 'نسبة ممتازة — استمر.',
    'ahead of': 'متقدم عن', 'behind': 'متأخر عن', 'Breakdown chart': 'رسم توزيع', 'Revenue chart': 'رسم الإيرادات', 'Revenue and Gross profit chart': 'رسم الإيرادات وإجمالي الربح',
    // register
    'Search, scan a barcode or IMEI…  (F2)': 'ابحث أو امسح الباركود أو IMEI…  (F2)', 'Search products': 'البحث عن المنتجات', 'Walk-in customer': 'عميل نقدي', 'Walk-in': 'عميل نقدي',
    'Add customer (F9)': 'إضافة عميل (F9)', 'Held': 'المعلّقة', 'Held sales': 'المبيعات المعلّقة', 'Cart': 'السلة', 'Cart is empty': 'السلة فارغة', 'Tap a product or scan a barcode / IMEI.': 'اضغط على منتج أو امسح الباركود / IMEI.',
    'Customers also buy': 'يشتري العملاء أيضًا', 'Discount': 'خصم', 'Clear the cart?': 'إفراغ السلة؟', 'All items in this sale will be removed.': 'ستُزال كل الأصناف من هذه العملية.',
    'Subtotal': 'المجموع الفرعي', 'Subtotal (excl. tax)': 'المجموع الفرعي (دون ضريبة)', 'Discounts': 'الخصومات', 'Trade-in credit': 'قيمة الاستبدال', 'Pay  (F4)': 'الدفع  (F4)',
    'Edit price or discount': 'تعديل السعر أو الخصم', 'Add another unit': 'إضافة قطعة أخرى', 'Remove trade-in': 'إزالة الاستبدال', 'Unit price': 'سعر القطعة', 'Discount type': 'نوع الخصم',
    'Remove line': 'حذف السطر', 'Discount on whole sale': 'خصم على كامل العملية', 'Percent %': 'نسبة %', 'Type': 'النوع', 'Value': 'القيمة', 'Remove discount': 'إزالة الخصم',
    'Trade-in device': 'جهاز للاستبدال', 'The value is credited against this sale': 'تُخصم القيمة من هذه العملية', 'Model': 'الموديل', 'IMEI / serial': 'IMEI / الرقم التسلسلي',
    '15-digit IMEI (dial *#06#)': 'IMEI من 15 رقمًا (اطلب *#06#)', 'Grade': 'الدرجة', 'A — like new': 'A — كالجديد', 'B — light wear': 'B — استعمال خفيف', 'C — heavy wear / cracked': 'C — استعمال كثيف / مكسور',
    'Offer to customer': 'العرض للعميل', 'Add trade-in': 'إضافة الاستبدال', ' (new model listing)': ' (صنف جديد)', '(new model listing)': '(صنف جديد)',
    '✓ Valid IMEI checksum': '✓ رقم IMEI صحيح', '⚠ Checksum does not match — double-check the digits': '⚠ رقم التحقق غير مطابق — راجع الأرقام',
    'Park this sale': 'تعليق هذه العملية', 'Note (who / why)': 'ملاحظة (من / لماذا)', 'e.g. Customer will come back after work': 'مثال: سيعود العميل بعد العمل', 'Hold sale': 'تعليق العملية',
    'Parked carts waiting for the customer': 'سلال معلّقة بانتظار العميل', 'Discard held sale?': 'تجاهل العملية المعلّقة؟', 'The parked cart will be deleted.': 'سيتم حذف السلة المعلّقة.',
    'No held sales': 'لا توجد مبيعات معلّقة', 'Use Hold (F8) to park a cart.': 'استخدم التعليق (F8) لإيقاف سلة مؤقتًا.', 'Sale resumed.': 'تم استئناف العملية.',
    'Sale parked. Resume it from “Held”.': 'تم تعليق العملية. استأنفها من «المعلّقة».', 'Auto-parked when resuming another sale': 'عُلّقت تلقائيًا عند استئناف عملية أخرى',
    'Customer getting cash from ATM': 'العميل يسحب نقودًا من الصراف',
    'Attach a customer': 'إضافة عميل', 'Customers earn loyalty points and get warranty tracking on their devices': 'يكسب العملاء نقاط ولاء وتُتابَع كفالات أجهزتهم',
    'Search by name or phone': 'ابحث بالاسم أو الهاتف', 'Remove customer': 'إزالة العميل', 'New customer': 'عميل جديد', 'No match — add them as a new customer.': 'لا نتيجة — أضفه كعميل جديد.',
    'Scan or type an IMEI / serial to select it': 'امسح أو اكتب IMEI / الرقم التسلسلي لاختياره', 'Add to cart': 'إضافة إلى السلة', 'Select at least one unit.': 'اختر قطعة واحدة على الأقل.',
    'That IMEI is not an available unit of this product.': 'هذا الرقم ليس قطعة متوفرة من هذا المنتج.', 'Purchase': 'شراء', 'Bought in': 'شراء من عميل',
    'Take payment': 'استلام الدفع', 'Total': 'الإجمالي', 'Remaining': 'المتبقي', 'Change due': 'الباقي للعميل', 'Amount': 'المبلغ', 'Payments': 'الدفعات',
    'Approval code / last 4 digits (optional)': 'رمز الموافقة / آخر 4 أرقام (اختياري)', 'Complete sale (Enter)': 'إتمام البيع (Enter)', 'Back to cart': 'العودة إلى السلة',
    'Remove payment': 'حذف الدفعة', 'Attach a customer with a balance': 'أضف عميلًا لديه رصيد', 'Gift receipt': 'إيصال هدية', 'Print receipt': 'طباعة الإيصال', 'New sale (Enter)': 'عملية جديدة (Enter)',
    'WhatsApp': 'واتساب', 'Several matches — click the product.': 'عدة نتائج — اضغط على المنتج.', 'No product, barcode or IMEI matches.': 'لا يوجد منتج أو باركود أو IMEI مطابق.',
    'No products found': 'لم يتم العثور على منتجات', 'Try another search, or scan the barcode.': 'جرّب بحثًا آخر أو امسح الباركود.', 'That unit is already in the cart.': 'هذه القطعة موجودة في السلة بالفعل.',
    'Add something to the cart first.': 'أضف شيئًا إلى السلة أولًا.', 'Nothing to hold.': 'لا يوجد ما يُعلّق.', 'Discount is larger than the line total.': 'الخصم أكبر من إجمالي السطر.',
    'Discount cannot exceed the total.': 'لا يمكن أن يتجاوز الخصم الإجمالي.', 'Enter the device IMEI or serial number.': 'أدخل IMEI أو الرقم التسلسلي للجهاز.', 'This IMEI is already in the system.': 'رقم IMEI هذا موجود في النظام.',
    'Enter the trade-in value.': 'أدخل قيمة الاستبدال.', 'Enter an amount.': 'أدخل مبلغًا.', 'Accept a trade-in device': 'قبول جهاز استبدال',
    // receipts
    'SALES RECEIPT': 'إيصال بيع', 'GIFT RECEIPT': 'إيصال هدية', 'Change': 'الباقي', 'Thank you!': 'شكرًا لك!', 'REPAIR CLAIM SLIP': 'إيصال استلام صيانة', 'X-REPORT (MID-SHIFT)': 'تقرير X (منتصف الوردية)', 'Z-REPORT': 'تقرير Z',
    'Thank you for shopping with us! Devices can be exchanged within 7 days with the receipt and original box.': 'شكرًا لتسوقكم معنا! يمكن استبدال الأجهزة خلال 7 أيام مع الإيصال والعلبة الأصلية.',
    'Wasfi Al-Tal St. (Gardens), Amman': 'شارع وصفي التل (الجاردنز)، عمّان', 'Sales tax no. 012345678': 'الرقم الضريبي 012345678',
    'Bring this slip to collect your device. Devices not collected within 60 days may be disposed of. We are not responsible for data loss — please back up.': 'أحضر هذا الإيصال لاستلام جهازك. قد يتم التخلص من الأجهزة غير المستلمة خلال 60 يومًا. لسنا مسؤولين عن فقدان البيانات — يرجى أخذ نسخة احتياطية.',
    // sales
    'Receipt no., customer, phone, product or IMEI': 'رقم الإيصال أو العميل أو الهاتف أو المنتج أو IMEI', 'Today': 'اليوم', 'Yesterday': 'أمس', 'Last 7 days': 'آخر 7 أيام', 'Last 30 days': 'آخر 30 يومًا',
    'Last 60 days': 'آخر 60 يومًا', 'Last 90 days': 'آخر 90 يومًا', 'All time': 'كل الأوقات', 'This month': 'هذا الشهر', 'Last month': 'الشهر الماضي', 'Custom…': 'مخصص…', 'Custom range': 'فترة مخصصة',
    'Any status': 'أي حالة', 'Any payment': 'أي طريقة دفع', 'Receipt': 'الإيصال', 'Date': 'التاريخ', 'Customer': 'العميل', 'Items': 'الأصناف', 'Staff': 'الموظف', 'Payment': 'الدفع', 'Status': 'الحالة',
    'No sales match these filters.': 'لا توجد مبيعات تطابق هذه الفلاتر.', 'Sales exported.': 'تم تصدير المبيعات.', 'Tax': 'الضريبة', 'Return / refund': 'إرجاع / استرداد', 'Trade-ins': 'أجهزة الاستبدال', 'Refunds': 'المرتجعات',
    'restocked': 'أُعيد للمخزون', 'not restocked': 'لم يُعد للمخزون', 'Refund to': 'الاسترداد إلى', 'Reason': 'السبب', 'Refund amount': 'مبلغ الاسترداد', 'Refund': 'استرداد',
    'Changed mind': 'غيّر رأيه', 'Faulty / defective': 'معطوب / به خلل', 'Wrong item': 'صنف خاطئ', 'Exchange': 'استبدال', 'Exchanged within 7 days': 'استبدال خلال 7 أيام', 'Price adjustment': 'تعديل سعر',
    'Wrong model': 'موديل خاطئ', 'Faulty out of box': 'معطوب من العلبة',
    'Put returned items back into sellable stock (untick for faulty items — serialized units are marked defective)': 'إعادة الأصناف المرتجعة إلى المخزون القابل للبيع (ألغِ التحديد للأصناف المعطوبة — تُعلَّم القطع المتسلسلة كمعطوبة)',
    'Choose what is being returned.': 'اختر ما يتم إرجاعه.', 'Items': 'الأصناف', 'each': 'للقطعة', 'Margin': 'الهامش',
    // products
    'Search name, brand, SKU or barcode': 'ابحث بالاسم أو العلامة أو الرمز أو الباركود', 'Low stock ': 'مخزون منخفض', 'IMEI tracked': 'متتبع بـ IMEI', 'Used & refurb': 'مستعمل ومجدد', 'Archived': 'مؤرشف',
    'Print labels': 'طباعة الملصقات', 'New product': 'منتج جديد', 'Product': 'المنتج', 'Brand': 'العلامة التجارية', 'Category': 'الفئة', 'Price': 'السعر', 'Sold 30d': 'المباع 30 يومًا', 'Stock': 'المخزون',
    'No products match.': 'لا توجد منتجات مطابقة.', 'Print shelf labels': 'طباعة ملصقات الرفوف', 'No products to label.': 'لا توجد منتجات للملصقات.', 'Add a product': 'إضافة منتج',
    'Product name': 'اسم المنتج', 'SKU': 'الرمز', 'Barcode (EAN / UPC)': 'الباركود (EAN / UPC)', 'Scan it': 'امسحه', 'Track IMEI / serial numbers': 'تتبّع أرقام IMEI / التسلسلية',
    'No — count quantity': 'لا — احتساب الكمية', 'Yes — each unit has an IMEI': 'نعم — لكل قطعة IMEI', 'Condition': 'الحالة', 'Warranty (months)': 'الكفالة (بالأشهر)', 'Reorder when stock ≤': 'إعادة الطلب عندما يكون المخزون ≤',
    'Main supplier': 'المورّد الرئيسي', 'Taxable': 'خاضع للضريبة', 'Exempt': 'معفى', 'Add product': 'إضافة المنتج', 'Product added.': 'تمت إضافة المنتج.', 'Product updated.': 'تم تحديث المنتج.',
    'Heads-up: the price is below cost.': 'تنبيه: السعر أقل من التكلفة.', 'Tracking mode can only change while the product has no stock history.': 'لا يمكن تغيير طريقة التتبّع إلا إذا لم يكن للمنتج سجل مخزون.',
    'Overview': 'نظرة عامة', 'Units / IMEI': 'القطع / IMEI', 'Stock history': 'سجل المخزون', 'Adjust stock': 'تسوية المخزون', 'Restore ': 'استعادة',
    'In stock ': 'في المخزون', 'Sold · 30 days': 'المباع · 30 يومًا', 'Days of cover': 'أيام التغطية', 'no recent sales': 'لا مبيعات حديثة', 'Units sold per week (12 weeks)': 'القطع المباعة أسبوعيًا (12 أسبوعًا)',
    'now': 'الآن', 'Barcode': 'الباركود', 'Warranty': 'الكفالة', 'No warranty': 'بدون كفالة', 'Supplier': 'المورّد', 'Tracking': 'التتبّع', 'Per IMEI / serial': 'حسب IMEI / الرقم التسلسلي', 'Quantity': 'الكمية',
    'Add units': 'إضافة قطع', 'IMEI / serial numbers (one per line)': 'أرقام IMEI / التسلسلية (رقم في كل سطر)', 'Unit cost': 'تكلفة القطعة', 'e.g. Found during audit': 'مثال: وُجد أثناء الجرد', 'Add to stock': 'إضافة إلى المخزون',
    'Source': 'المصدر', 'Cost': 'التكلفة', 'Change ': 'التغيير', 'Balance': 'الرصيد', 'Note': 'ملاحظة', 'Ref': 'المرجع', 'No movements yet.': 'لا توجد حركات بعد.', 'No units yet.': 'لا توجد قطع بعد.',
    'Unit status': 'حالة القطعة', 'Unit updated.': 'تم تحديث القطعة.', 'Sold units change status through a refund.': 'تتغير حالة القطع المباعة عبر الاسترداد فقط.', 'Manual add': 'إضافة يدوية',
    'Damaged': 'تالف', 'Lost / stolen': 'مفقود / مسروق', 'Found': 'تم العثور عليه', 'Correction': 'تصحيح', 'Internal use': 'استخدام داخلي', 'Supplier return': 'إرجاع للمورّد', 'No change.': 'لا تغيير.',
    'Stock cannot go below zero.': 'لا يمكن أن يقل المخزون عن صفر.', 'Use unit status for serialized items.': 'استخدم حالة القطعة للأصناف المتسلسلة.',
    // IMEI lookup
    'IMEI / serial lookup': 'البحث عن IMEI / رقم تسلسلي', 'IMEI or serial': 'IMEI أو الرقم التسلسلي', 'IMEI lookup': 'البحث عن IMEI', 'Timeline': 'التسلسل الزمني', 'Open sale': 'فتح عملية البيع',
    'valid IMEI checksum': 'رقم IMEI صحيح', 'serial number': 'رقم تسلسلي', 'Bought from': 'تم الشراء من', 'Supplier ': 'المورّد', 'Unit cost ': 'تكلفة القطعة', 'Warranty expired': 'انتهت الكفالة',
    // stock
    'Movements ledger, counts, IMEI audits and buy-ins': 'سجل الحركات والجرد وتدقيق IMEI وشراء الأجهزة', 'Buy used device': 'شراء جهاز مستعمل', 'Movements': 'الحركات', 'IMEI audit': 'تدقيق IMEI', 'Valuation': 'التقييم',
    'Product, reference or IMEI': 'المنتج أو المرجع أو IMEI', 'All movement types': 'كل أنواع الحركات', 'Reference': 'المرجع', 'Qty': 'الكمية', 'Note / user': 'ملاحظة / مستخدم',
    'Count what is physically on the shelf. Blank rows are skipped. Your counts are kept as you type, so you can finish later. Serialized phones are counted with the IMEI audit tab.': 'عُدّ الموجود فعليًا على الرف. تُتجاهل الأسطر الفارغة. تُحفظ أرقامك أثناء الكتابة لتكمل لاحقًا. تُجرد الهواتف المتسلسلة من تبويب تدقيق IMEI.',
    'Clear counts': 'مسح الأرقام', 'Apply count': 'اعتماد الجرد', 'System': 'النظام', 'Counted': 'المعدود', 'Variance': 'الفرق', 'Enter at least one count.': 'أدخل رقمًا واحدًا على الأقل.', 'Apply a stock count': 'اعتماد جرد المخزون',
    'Scan all IMEI-tracked devices you can physically see. The audit compares them with what the system says is in stock.': 'امسح كل الأجهزة المتتبعة بـ IMEI الموجودة أمامك. يقارنها التدقيق بما يقول النظام إنه في المخزون.',
    'Scan every phone on the shelf — one IMEI per line…': 'امسح كل هاتف على الرف — رقم IMEI في كل سطر…', 'Fill demo scan': 'تعبئة مسح تجريبي', 'Expected': 'المتوقع', 'Unexpected': 'غير متوقع',
    'Not scanned (should be on the shelf)': 'لم يُمسح (يفترض أن يكون على الرف)', 'Mark missing': 'تعليم كمفقود', 'Scanned but recorded as not in stock': 'تم مسحه لكنه مسجل كغير متوفر', 'Unknown IMEIs': 'أرقام IMEI غير معروفة',
    'Units on hand': 'القطع المتوفرة', 'Value at cost': 'القيمة بسعر التكلفة', 'Value at retail': 'القيمة بسعر البيع', 'Units': 'القطع', 'At cost': 'بسعر التكلفة', 'At retail': 'بسعر البيع', 'Share of stock value (cost)': 'حصة قيمة المخزون (بالتكلفة)',
    'Buy a used device from a customer': 'شراء جهاز مستعمل من عميل', 'Model (pick a used listing, or create one under Products first)': 'الموديل (اختر صنفًا مستعملًا أو أنشئه من المنتجات أولًا)', 'Buy & add to stock': 'شراء وإضافة للمخزون',
    'Pay customer by': 'الدفع للعميل عبر', 'Cash from drawer': 'نقدًا من الدرج', 'Seller (customer)': 'البائع (العميل)', 'Checks done / notes': 'الفحوصات / ملاحظات', 'iCloud/Google lock off · battery health · ID checked': 'قفل iCloud/Google مُلغى · صحة البطارية · تم التحقق من الهوية',
    'Record who sold the device (ID check is required for second-hand phones).': 'سجّل من باع الجهاز (التحقق من الهوية إلزامي للهواتف المستعملة).', 'Warning: IMEI checksum does not match.': 'تحذير: رقم التحقق في IMEI غير مطابق.',
    'Choose a serialized (IMEI) product.': 'اختر منتجًا متسلسلًا (IMEI).', 'Open a shift first — the payout comes from the drawer.': 'افتح وردية أولًا — الدفع يكون من الدرج.', 'Choose the customer to receive store credit.': 'اختر العميل الذي سيحصل على رصيد المتجر.',
    // purchasing
    'Purchase orders, receiving with IMEI capture, suppliers and smart reorder': 'أوامر الشراء والاستلام مع تسجيل IMEI والموردون وإعادة الطلب الذكية', 'New purchase order': 'أمر شراء جديد', 'Purchase orders': 'أوامر الشراء', 'Suppliers': 'الموردون',
    'PO': 'أمر الشراء', 'Created': 'تاريخ الإنشاء', 'Value ': 'القيمة', 'No purchase orders yet.': 'لا توجد أوامر شراء بعد.', 'Sells / week': 'المبيع / أسبوع', 'Days left': 'الأيام المتبقية', 'Order qty': 'كمية الطلب', 'Est. cost': 'التكلفة التقديرية',
    'Create draft POs': 'إنشاء أوامر شراء مسودة', 'Nothing to reorder': 'لا يوجد ما يُعاد طلبه', 'All items have enough cover.': 'كل الأصناف لديها تغطية كافية.', 'Add supplier': 'إضافة مورّد', 'Contact': 'جهة الاتصال', 'Phone': 'الهاتف', 'Email': 'البريد الإلكتروني', 'Terms': 'شروط الدفع',
    'Received (all time)': 'المستلم (كل الأوقات)', 'New supplier': 'مورّد جديد', 'Company': 'الشركة', 'Contact person': 'الشخص المسؤول', 'Payment terms': 'شروط الدفع', 'Supplier saved.': 'تم حفظ المورّد.',
    'Expected delivery': 'التسليم المتوقع', 'Note for supplier': 'ملاحظة للمورّد', 'Lines': 'الأسطر', 'Add a product…': 'إضافة منتج…', 'Order value': 'قيمة الطلب', 'Save draft': 'حفظ كمسودة', 'No lines yet — add products below.': 'لا توجد أسطر بعد — أضف منتجات بالأسفل.',
    'Add at least one product.': 'أضف منتجًا واحدًا على الأقل.', 'Line total': 'إجمالي السطر', 'Cancel PO': 'إلغاء أمر الشراء', 'Cancel this purchase order?': 'إلغاء أمر الشراء هذا؟', 'It will be kept for reference.': 'سيُحفظ للرجوع إليه.',
    'Mark ordered': 'تعليم كمطلوب', 'Marked as ordered.': 'تم التعليم كمطلوب.', 'Receive stock': 'استلام البضاعة', 'Purchase order': 'أمر شراء', 'Supplier:': 'المورّد:',
    'Enter what actually arrived. IMEI-tracked items need one IMEI/serial per unit — scan them straight into the box.': 'أدخل ما وصل فعليًا. الأصناف المتتبعة بـ IMEI تحتاج رقمًا لكل قطعة — امسحها مباشرة في المربع.',
    'Generate demo IMEIs': 'توليد أرقام IMEI تجريبية', 'Receive': 'استلام', 'Nothing to receive.': 'لا يوجد ما يُستلم.', 'Stock received and costs updated.': 'تم استلام البضاعة وتحديث التكاليف.', 'Purchase order not found.': 'أمر الشراء غير موجود.',
    'Created from smart reorder': 'أُنشئ من إعادة الطلب الذكية', 'Ask about Ramadan bundle pricing.': 'الاستفسار عن أسعار عروض رمضان.', 'Net 30': 'آجل 30 يومًا', 'Net 15': 'آجل 15 يومًا', 'Net 7': 'آجل 7 أيام', 'Cash on delivery': 'الدفع عند الاستلام', 'Prepaid': 'مدفوع مسبقًا',
    // customers
    'Full name': 'الاسم الكامل', 'Mobile (07XXXXXXXX)': 'الجوال (07XXXXXXXX)', 'Notes': 'ملاحظات', 'Customer saved.': 'تم حفظ العميل.', 'Search name, phone or email': 'ابحث بالاسم أو الهاتف أو البريد',
    'Visits': 'الزيارات', 'Spent': 'المشتريات', 'Points': 'النقاط', 'Credit': 'الرصيد', 'Last visit': 'آخر زيارة', 'Lifetime spend': 'إجمالي المشتريات', 'Purchase history': 'سجل المشتريات',
    'No IMEI-tracked purchases.': 'لا توجد مشتريات متتبعة بـ IMEI.', 'No purchases yet.': 'لا توجد مشتريات بعد.', 'Adjust credit': 'تعديل الرصيد', 'Start sale': 'بدء عملية بيع',
    'Enter a Jordanian mobile number like 0791234567.': 'أدخل رقم جوال أردني مثل 0791234567.', 'A customer with this phone number already exists.': 'يوجد عميل بهذا الرقم بالفعل.',
    'Prefers WhatsApp messages.': 'يفضّل رسائل واتساب.', 'Business account — 3 company phones.': 'حساب شركة — 3 هواتف للشركة.', 'Credit cannot go below zero.': 'لا يمكن أن يقل الرصيد عن صفر.',
    // repairs
    'Check in a device': 'استلام جهاز للصيانة', 'Check in a repair': 'استلام صيانة', 'Empty': 'فارغ', 'Ticket': 'التذكرة', 'Device': 'الجهاز', 'Issue': 'المشكلة', 'Checked in': 'تاريخ الاستلام',
    'Device model': 'موديل الجهاز', 'e.g. iPhone 13': 'مثال: iPhone 13', 'Reported problem': 'المشكلة المبلّغ عنها', 'Condition on arrival': 'الحالة عند الاستلام', 'Scratches, dents…': 'خدوش، انبعاجات…',
    'Left with device': 'المتروك مع الجهاز', 'Case, SIM tray, charger': 'غطاء، درج الشريحة، شاحن', 'Cash deposit taken': 'العربون النقدي المستلم', 'Promised by': 'الموعد المتفق عليه', 'Technician': 'الفني', 'Create ticket': 'إنشاء تذكرة',
    'Open a shift to take a cash deposit.': 'افتح وردية لاستلام عربون نقدي.', 'This ticket was cancelled.': 'تم إلغاء هذه التذكرة.', 'Problem': 'المشكلة', 'Estimate': 'التقدير', 'Deposit paid': 'العربون المدفوع', 'Unassigned': 'غير مسند',
    'Parts & labour': 'القطع والأجرة', 'Labour': 'الأجرة', 'Labour charge': 'أجرة العمل', 'Add a part from stock…': 'إضافة قطعة من المخزون…', 'Return part to stock': 'إرجاع القطعة للمخزون', 'Balance due': 'المبلغ المستحق',
    'Notes & history': 'الملاحظات والسجل', 'Add a note (e.g. quoted customer 60 JD, approved)': 'أضف ملاحظة (مثال: عرض 60 دينارًا على العميل ووافق)', 'Cancel ticket': 'إلغاء التذكرة', 'Cancel repair': 'إلغاء الصيانة',
    'Claim slip': 'إيصال الاستلام', 'Collect & charge': 'التسليم والتحصيل', 'Add labour or parts before charging.': 'أضف الأجرة أو القطع قبل التحصيل.', 'Repair added to the cart — take payment to close the ticket.': 'أُضيفت الصيانة إلى السلة — استلم الدفع لإغلاق التذكرة.',
    'Tip: use WhatsApp to tell the customer it is ready.': 'نصيحة: أبلغ العميل عبر واتساب بأن الجهاز جاهز.', 'Only stocked parts can be used.': 'يمكن استخدام القطع المخزنة فقط.', 'Device checked in': 'تم استلام الجهاز',
    'Opened device for inspection': 'تم فتح الجهاز للفحص', 'Board damaged — customer declined the quote': 'اللوحة الأم تالفة — رفض العميل عرض السعر',
    'Cracked screen, touch works': 'شاشة مكسورة، اللمس يعمل', 'Screen black after a drop': 'شاشة سوداء بعد سقوط', 'Battery drains fast (health 71%)': 'البطارية تفرغ بسرعة (الصحة 71%)', 'Not charging — port loose': 'لا يشحن — المنفذ مرتخٍ',
    'Face ID not working after screen change elsewhere': 'Face ID لا يعمل بعد تغيير الشاشة في مكان آخر', 'Back glass broken': 'الزجاج الخلفي مكسور', 'Speaker crackling': 'طقطقة في السماعة', 'Water damage — no power': 'تلف بالماء — لا يعمل',
    'Scratches on frame': 'خدوش على الإطار', 'No case, light wear': 'بدون غطاء، استعمال خفيف', 'Good overall': 'جيد عمومًا', 'Dent on corner': 'انبعاج في الزاوية', 'Charger': 'شاحن', 'Case': 'غطاء',
    // shifts
    'Drawer float, cash movements, blind close and Z-reports': 'رصيد الدرج وحركات النقد والإغلاق الأعمى وتقارير Z', 'Current shift': 'الوردية الحالية', 'Expected in drawer': 'المتوقع في الدرج', 'Opening float': 'الرصيد الافتتاحي',
    'Takings by method': 'المقبوضات حسب الطريقة', 'No sales yet.': 'لا توجد مبيعات بعد.', 'Cash in / out': 'إدخال / إخراج نقد', 'No cash movements.': 'لا توجد حركات نقدية.', 'Cash in': 'إدخال نقد', 'Cash out / payout': 'إخراج نقد / صرف',
    'X-report': 'تقرير X', 'Close shift': 'إغلاق الوردية', 'Open a shift to start selling. The float is the cash you start with in the drawer.': 'افتح وردية لبدء البيع. الرصيد الافتتاحي هو النقد الذي تبدأ به في الدرج.',
    'Open shift': 'فتح وردية', 'Shift history': 'سجل الورديات', 'Opened by': 'فتحها', 'Hours': 'الساعات', 'Expected cash': 'النقد المتوقع', 'Open a shift': 'فتح وردية', 'Count the cash in the drawer before the first sale': 'عُدّ النقد في الدرج قبل أول عملية بيع',
    'Shift opened.': 'تم فتح الوردية.', 'A shift is already open.': 'توجد وردية مفتوحة بالفعل.', 'No open shift.': 'لا توجد وردية مفتوحة.', 'Cash into drawer': 'إدخال نقد إلى الدرج', 'Cash out of drawer': 'إخراج نقد من الدرج',
    'e.g. Change from bank': 'مثال: فكة من البنك', 'e.g. Courier, supplies, refund of deposit': 'مثال: توصيل، مستلزمات، إرجاع عربون', 'Recorded.': 'تم التسجيل.', 'Counted total': 'إجمالي المعدود',
    'Blind count — count the drawer without seeing the expected amount': 'عدّ أعمى — عُدّ الدرج دون رؤية المبلغ المتوقع', 'Close & print Z': 'إغلاق وطباعة Z', 'Shift closed': 'تم إغلاق الوردية', 'Print Z-report': 'طباعة تقرير Z',
    'Opened': 'الفتح', 'Gross sales': 'إجمالي المبيعات', 'Discounts given': 'الخصومات الممنوحة', 'Sales tax': 'ضريبة المبيعات', 'Net': 'الصافي', '+ Cash sales': '+ مبيعات نقدية', '− Cash refunds': '− مرتجعات نقدية',
    '+ Cash in': '+ إدخال نقد', '− Cash out': '− إخراج نقد', 'Cleaning supplies': 'مواد تنظيف', 'Courier': 'توصيل', 'Coffee & water': 'قهوة وماء', 'Counted twice': 'تم العد مرتين',
    // reports
    'Overview ': 'نظرة عامة', 'Categories & brands': 'الفئات والعلامات', 'Busy times': 'أوقات الذروة', 'Revenue & gross profit by day': 'الإيرادات وإجمالي الربح يوميًا', 'Payment methods': 'طرق الدفع',
    'Revenue by category': 'الإيرادات حسب الفئة', 'Net revenue': 'صافي الإيرادات', 'vs previous period': 'مقارنة بالفترة السابقة', 'Units sold': 'القطع المباعة', 'Share': 'الحصة', 'Staff member': 'الموظف',
    'On hand': 'المتوفر', 'When do customers buy? (revenue by weekday × hour)': 'متى يشتري العملاء؟ (الإيرادات حسب اليوم × الساعة)', 'Darker = more revenue. Use it to plan staff and promotions.': 'اللون الأغمق = إيرادات أكثر. استخدمه لتخطيط الموظفين والعروض.',
    'Revenue by weekday': 'الإيرادات حسب أيام الأسبوع', 'Sales by weekday and hour': 'المبيعات حسب اليوم والساعة', 'Taxable sales (excl. tax)': 'المبيعات الخاضعة للضريبة (دون ضريبة)', 'Tax reversed by refunds': 'ضريبة معكوسة بالمرتجعات',
    'Net tax payable': 'صافي الضريبة المستحقة', 'Exempt sales (top-up cards etc.)': 'مبيعات معفاة (بطاقات الشحن وغيرها)', 'No dead stock — everything is moving.': 'لا يوجد مخزون راكد — كل شيء يتحرك.', 'From': 'من', 'To': 'إلى',
    'Metric': 'المؤشر', 'Period': 'الفترة', 'Net of tax': 'الصافي دون ضريبة', 'Cost of goods': 'تكلفة البضاعة', 'Transactions ': 'المعاملات',
    // settings
    'Shop & receipt': 'المتجر والإيصال', 'Tax, discounts & loyalty': 'الضريبة والخصومات والولاء', 'Staff & PINs': 'الموظفون والرموز', 'Backup & data': 'النسخ الاحتياطي والبيانات', 'Audit log': 'سجل التدقيق',
    'Cloud sync': 'المزامنة السحابية', 'Shop details, tax, loyalty, staff and data': 'بيانات المتجر والضريبة والولاء والموظفين والبيانات', 'Backup and data': 'النسخ الاحتياطي والبيانات', 'Cloud sync with Supabase': 'المزامنة السحابية مع Supabase',
    'Shop name': 'اسم المتجر', 'Address / branch': 'العنوان / الفرع', 'Tax registration line': 'سطر الرقم الضريبي', 'Currency label': 'رمز العملة', 'Shown before amounts': 'يظهر بجانب المبالغ', 'Receipt footer': 'تذييل الإيصال',
    'Receipt preview': 'معاينة الإيصال', 'Make a sale to preview.': 'قم بعملية بيع للمعاينة.', 'Settings saved.': 'تم حفظ الإعدادات.', 'Sales tax rate (%)': 'نسبة ضريبة المبيعات (%)', 'Jordan general sales tax is 16%': 'ضريبة المبيعات العامة في الأردن 16%',
    'Shelf prices include tax': 'أسعار الرفوف شاملة الضريبة', 'Max discount a cashier may give (%)': 'أقصى خصم يمنحه الكاشير (%)', 'Above this a manager PIN is needed': 'فوق ذلك يلزم رمز المدير',
    'Loyalty points earned per 1 JD': 'نقاط الولاء المكتسبة لكل 1 دينار', 'Value of 1 point (JD)': 'قيمة النقطة الواحدة (دينار)', '0.01 = 1% back': '0.01 = استرداد 1%', 'Default opening float (JD)': 'الرصيد الافتتاحي الافتراضي (دينار)',
    'Supplier lead time (days)': 'مدة توريد المورّد (أيام)', 'Used by smart reorder': 'تُستخدم في إعادة الطلب الذكية', 'Days of stock to cover after delivery': 'أيام المخزون المطلوب تغطيتها بعد التسليم', 'Auto-lock after minutes idle (0 = off)': 'القفل التلقائي بعد دقائق خمول (0 = معطّل)',
    'Add staff member': 'إضافة موظف', 'Name': 'الاسم', 'Role': 'الدور', 'Sales (30 days)': 'المبيعات (30 يومًا)', 'What each role can do': 'صلاحيات كل دور', 'Permission': 'الصلاحية',
    'New staff member': 'موظف جديد', 'Colour': 'اللون', 'PIN (4–6 digits)': 'الرمز (4–6 أرقام)', 'New PIN (leave blank to keep)': 'رمز جديد (اتركه فارغًا للإبقاء)', 'Can sign in': 'يمكنه تسجيل الدخول', 'Staff saved.': 'تم حفظ الموظف.',
    'PIN must be 4–6 digits.': 'يجب أن يتكون الرمز من 4–6 أرقام.', 'Choose a PIN no one else uses.': 'اختر رمزًا لا يستخدمه غيرك.', 'Set a PIN for the new staff member.': 'عيّن رمزًا للموظف الجديد.', 'At least one active owner is required.': 'يلزم وجود مالك نشط واحد على الأقل.',
    'Backup': 'النسخ الاحتياطي', 'Download backup': 'تنزيل نسخة احتياطية', 'Demo data': 'البيانات التجريبية', 'Regenerate 60 days of realistic sales, stock, repairs and shifts. This wipes your changes.': 'إعادة توليد 60 يومًا من المبيعات والمخزون والصيانة والورديات الواقعية. سيمحو هذا تغييراتك.',
    'Reset demo data': 'إعادة ضبط البيانات التجريبية', 'Reset demo data?': 'إعادة ضبط البيانات التجريبية؟', 'All sales, stock, customers and settings return to the generated sample data.': 'ستعود كل المبيعات والمخزون والعملاء والإعدادات إلى البيانات التجريبية.',
    'Demo data restored.': 'تمت استعادة البيانات التجريبية.', 'Restore this backup?': 'استعادة هذه النسخة؟', 'Backup restored.': 'تمت استعادة النسخة الاحتياطية.', 'Could not read that file.': 'تعذرت قراءة الملف.',
    'This file is not a Signal POS backup.': 'هذا الملف ليس نسخة احتياطية من Signal POS.', 'When': 'الوقت', 'Who': 'المستخدم', 'Action': 'الإجراء', 'Detail': 'التفاصيل', 'No activity yet.': 'لا يوجد نشاط بعد.',
    'Reset demo is turned off while this till is connected to a cloud shop, so real data can never be wiped by accident.': 'إعادة الضبط التجريبية معطّلة أثناء اتصال هذا الكاشير بمتجر سحابي، حتى لا تُمسح البيانات الحقيقية بالخطأ.',
    'Reset demo is off for cloud shops. Disconnect this till first (Settings → Cloud sync).': 'إعادة الضبط التجريبية معطّلة للمتاجر السحابية. افصل هذا الكاشير أولًا (الإعدادات ← المزامنة السحابية).',
    'System': 'النظام', 'Downloaded a backup': 'تم تنزيل نسخة احتياطية', 'Updated settings': 'تم تحديث الإعدادات', 'Demo data generated': 'تم توليد البيانات التجريبية',
    // cloud
    'How cloud sync works': 'كيف تعمل المزامنة السحابية', 'Move this shop to the cloud': 'نقل هذا المتجر إلى السحابة', 'Join an existing cloud shop': 'الانضمام إلى متجر سحابي قائم',
    'Sync sales, stock, IMEIs, customers, repairs and shifts across every till and keep a cloud copy of everything.': 'زامن المبيعات والمخزون وأرقام IMEI والعملاء والصيانة والورديات بين كل نقاط البيع واحتفظ بنسخة سحابية من كل شيء.',
    'Start with': 'البدء بـ', 'Upload this till’s current data (demo data or your own)': 'رفع بيانات هذا الكاشير الحالية (تجريبية أو بياناتك)', 'Start an empty shop': 'بدء متجر فارغ', 'Owner name': 'اسم المالك', 'Owner PIN': 'رمز المالك',
    'Only the owner can create a cloud shop.': 'يمكن للمالك فقط إنشاء متجر سحابي.', 'Create cloud shop': 'إنشاء متجر سحابي', 'Uploading…': 'جارٍ الرفع…', 'Paste the shop code': 'الصق رمز المتجر', 'Paste the shop code here': 'الصق رمز المتجر هنا', 'Join shop': 'انضمام إلى المتجر',
    'Already have a cloud shop on another till? Paste its shop code to connect this one.': 'لديك متجر سحابي على كاشير آخر؟ الصق رمزه لربط هذا الكاشير.', 'Create the cloud shop?': 'إنشاء المتجر السحابي؟',
    'A new, empty shop is created in the cloud and this till switches to it. The local demo stays in this browser.': 'سيُنشأ متجر جديد فارغ في السحابة وينتقل إليه هذا الكاشير. تبقى النسخة التجريبية المحلية في هذا المتصفح.',
    'Enter a shop name.': 'أدخل اسم المتجر.', 'Enter the owner’s name.': 'أدخل اسم المالك.', 'The PIN must be 4–6 digits.': 'يجب أن يتكون الرمز من 4–6 أرقام.',
    'Every till keeps a full copy of the shop, so selling never stops when the internet drops. Changes upload within a second and other tills pick them up every 15 seconds.': 'يحتفظ كل كاشير بنسخة كاملة من المتجر، فلا يتوقف البيع عند انقطاع الإنترنت. تُرفع التغييرات خلال ثانية وتستلمها نقاط البيع الأخرى كل 15 ثانية.',
    'Data is stored in Supabase (Postgres). Tables are locked down: the only way in is through database functions that check your secret shop code.': 'تُخزّن البيانات في Supabase (Postgres). الجداول مقفلة: الطريق الوحيد للوصول عبر دوال قاعدة البيانات التي تتحقق من رمز متجرك السري.',
    'Stock levels are rebuilt from the movement ledger, so two tills selling the same item at once never lose a sale. Receipt, PO and repair numbers come from blocks reserved on the server, so tills never repeat a number.': 'تُحسب كميات المخزون من سجل الحركات، فلا تضيع عملية بيع إذا باع كاشيران الصنف نفسه معًا. وتأتي أرقام الإيصالات وأوامر الشراء والصيانة من دفعات محجوزة على الخادم فلا تتكرر.',
    'If two tills edit the same record (for example a product price) at the same moment, the last change wins.': 'إذا عدّل كاشيران السجل نفسه (مثل سعر منتج) في اللحظة نفسها، يُعتمد آخر تعديل.',
    'Connected to the cloud': 'متصل بالسحابة', 'Shop': 'المتجر', 'Waiting to upload': 'بانتظار الرفع', 'Records in cloud': 'السجلات في السحابة', 'Cloud shop since': 'متجر سحابي منذ', 'This till': 'هذا الكاشير', 'Last error': 'آخر خطأ',
    'Sync now': 'مزامنة الآن', 'Show shop code': 'عرض رمز المتجر', 'Disconnect or delete': 'الفصل أو الحذف', 'Disconnect this till': 'فصل هذا الكاشير', 'Delete cloud shop': 'حذف المتجر السحابي',
    'Disconnecting removes the shop from this till only; the cloud copy and other tills are untouched. Deleting erases the shop from the cloud for every till.': 'الفصل يزيل المتجر من هذا الكاشير فقط؛ تبقى النسخة السحابية ونقاط البيع الأخرى كما هي. الحذف يمحو المتجر من السحابة لكل نقاط البيع.',
    'Changes not uploaded yet': 'تغييرات لم تُرفع بعد', 'Disconnect anyway': 'الفصل على أي حال', 'Disconnect this till?': 'فصل هذا الكاشير؟', 'The till goes back to the local demo. You can rejoin with the shop code.': 'يعود الكاشير إلى النسخة التجريبية المحلية. يمكنك الانضمام مجددًا برمز المتجر.',
    'Disconnect': 'فصل', 'Disconnected.': 'تم الفصل.', 'Delete the cloud shop': 'حذف المتجر السحابي', 'Delete forever': 'حذف نهائي', 'The name did not match — nothing was deleted.': 'الاسم غير مطابق — لم يُحذف شيء.', 'Cloud shop deleted.': 'تم حذف المتجر السحابي.',
    'Synced.': 'تمت المزامنة.', 'Sync did not finish.': 'لم تكتمل المزامنة.', 'Syncing…': 'جارٍ المزامنة…', 'Syncing': 'جارٍ المزامنة', 'Offline': 'غير متصل', 'Sync problem': 'مشكلة في المزامنة', 'Connecting…': 'جارٍ الاتصال…',
    'Your cloud shop is ready': 'متجرك السحابي جاهز', 'Shop code': 'رمز المتجر', 'Copy code': 'نسخ الرمز', 'Shop code copied.': 'تم نسخ رمز المتجر.', 'Select and copy the code.': 'حدد الرمز وانسخه.',
    'Other tills join this shop with this code (Settings → Cloud sync, or “Join a cloud shop” on the lock screen).': 'تنضم نقاط البيع الأخرى إلى هذا المتجر بهذا الرمز (الإعدادات ← المزامنة السحابية، أو «الانضمام إلى متجر سحابي» في شاشة القفل).',
    'Treat it like a password: anyone with the code can open this shop’s data. Don’t post it publicly. Owners can show it again here on any connected till.': 'تعامل معه ككلمة مرور: أي شخص لديه الرمز يمكنه فتح بيانات هذا المتجر. لا تنشره علنًا. يمكن للمالك عرضه مجددًا هنا على أي كاشير متصل.',
    'Join this cloud shop?': 'الانضمام إلى هذا المتجر السحابي؟', 'This till will switch to the shared shop data. The local demo stays in this browser and comes back if you disconnect.': 'سينتقل هذا الكاشير إلى بيانات المتجر المشتركة. تبقى النسخة التجريبية في هذا المتصفح وتعود عند الفصل.',
    'Downloading shop data…': 'جارٍ تنزيل بيانات المتجر…', 'Connect this till to a shop that already syncs with the cloud': 'اربط هذا الكاشير بمتجر يتزامن مع السحابة بالفعل',
    'That shop code was not recognised.': 'لم يتم التعرف على رمز المتجر.', 'Too many cloud shops were created from this network today. Try again tomorrow.': 'أُنشئ عدد كبير من المتاجر السحابية من هذه الشبكة اليوم. حاول غدًا.',
    'Enter a shop name (1–80 characters).': 'أدخل اسم المتجر (1–80 حرفًا).', 'Some data could not be uploaded.': 'تعذر رفع بعض البيانات.', 'Upload batch rejected.': 'رُفضت دفعة الرفع.', 'This cloud shop has reached its record limit.': 'وصل هذا المتجر السحابي إلى حد السجلات.',
    'Can’t reach the cloud — check the internet connection.': 'تعذر الوصول إلى السحابة — تحقق من اتصال الإنترنت.', "Can't reach the cloud — check the internet connection.": 'تعذر الوصول إلى السحابة — تحقق من اتصال الإنترنت.',
    'This shop has no data yet. If it was created a moment ago, wait a few seconds and try again.': 'لا توجد بيانات في هذا المتجر بعد. إذا أُنشئ للتو، انتظر بضع ثوانٍ وحاول مجددًا.', 'This shop is still uploading — try again in a few seconds.': 'ما زال المتجر يرفع البيانات — حاول بعد بضع ثوانٍ.',
    'That is not a shop code. It looks like “xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.SPOS-…” — paste the whole code.': 'هذا ليس رمز متجر. يبدو بالشكل «xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.SPOS-…» — الصق الرمز كاملًا.',
    // manager override & permissions
    'Manager approval': 'موافقة المدير', 'Demo PINs: Owner 1111 · Manager 2222': 'الرموز التجريبية: المالك 1111 · المدير 2222', 'PIN not recognised or not allowed.': 'الرمز غير معروف أو غير مسموح.', 'This action': 'هذا الإجراء',
    'Ask a manager to unlock this area.': 'اطلب من المدير فتح هذا القسم.', 'Manager sign-in': 'دخول المدير', 'Something went wrong rendering this page.': 'حدث خطأ أثناء عرض هذه الصفحة.',
    // palette & help
    'Jump to a page, product, customer, receipt, IMEI or repair…': 'انتقل إلى صفحة أو منتج أو عميل أو إيصال أو IMEI أو صيانة…', 'Page': 'صفحة', 'Help': 'مساعدة',
    'Open / close shift': 'فتح / إغلاق الوردية', 'Search everything / command palette': 'البحث في كل شيء / لوحة الأوامر', 'Register: focus search & scanner': 'نقطة البيع: التركيز على البحث والماسح', 'Register: take payment': 'نقطة البيع: استلام الدفع',
    'Register: hold the sale': 'نقطة البيع: تعليق العملية', 'Register: attach a customer': 'نقطة البيع: إضافة عميل', 'Close a dialog': 'إغلاق النافذة', 'Scan anywhere': 'المسح في أي مكان',
    'A barcode scanner works on any page: IMEIs open the device history, product barcodes add to the cart on the register': 'يعمل ماسح الباركود في أي صفحة: أرقام IMEI تفتح سجل الجهاز، وباركود المنتجات يضيفها إلى السلة في نقطة البيع',
    'Locked after inactivity.': 'تم القفل بعد عدم النشاط.',
    // core errors
    'The cart is empty.': 'السلة فارغة.', 'A product in the cart no longer exists.': 'منتج في السلة لم يعد موجودًا.', 'The sale is not fully paid.': 'لم تُدفع العملية بالكامل.', 'Attach a customer to use store credit or points.': 'أضف عميلًا لاستخدام رصيد المتجر أو النقاط.',
    'Not enough store credit.': 'رصيد المتجر غير كافٍ.', 'Not enough loyalty points.': 'نقاط الولاء غير كافية.', 'Sale not found.': 'عملية البيع غير موجودة.', 'Choose at least one item to return.': 'اختر صنفًا واحدًا على الأقل للإرجاع.',
    'Store credit needs a customer on the sale.': 'رصيد المتجر يتطلب وجود عميل في العملية.', 'Returned as defective': 'أُرجع كمعطوب', 'Shop created': 'تم إنشاء المتجر',
    // kit / time
    'just now': 'الآن', 'Close ': 'إغلاق',
    // weekdays
    'Sunday': 'الأحد', 'Monday': 'الاثنين', 'Tuesday': 'الثلاثاء', 'Wednesday': 'الأربعاء', 'Thursday': 'الخميس', 'Friday': 'الجمعة', 'Saturday': 'السبت',
    'Sun': 'أحد', 'Mon': 'اثنين', 'Tue': 'ثلاثاء', 'Wed': 'أربعاء', 'Thu': 'خميس', 'Fri': 'جمعة', 'Sat': 'سبت',
    // audit actions & misc
    'login': 'دخول', 'lock': 'قفل', 'sale': 'بيع', 'refund': 'استرداد', 'hold': 'تعليق', 'price': 'سعر', 'product': 'منتج', 'stock': 'مخزون', 'count': 'جرد', 'unit': 'قطعة',
    'customer': 'عميل', 'credit': 'رصيد', 'supplier': 'مورّد', 'repair': 'صيانة', 'shift': 'وردية', 'cash': 'نقد', 'staff': 'موظفون', 'settings': 'إعدادات', 'override': 'موافقة', 'backup': 'نسخ احتياطي', 'cloud': 'سحابة',
    'TOTAL': 'الإجمالي', 'Generic': 'عام', 'Multi': 'متعدد', 'Restore the sample data': 'استعادة البيانات التجريبية', '4–6 digits': '4–6 أرقام', 'discount': 'خصم', 'Owner name ': 'اسم المالك',
    'Language': 'اللغة', 'English': 'English', 'العربية': 'العربية'
  };

  /* ---------- sentence patterns ({0}, {1}… are kept, then translated themselves if possible) ---------- */
  const P = [
    ['{0} written off', 'شُطب {0}'], ['{0} ({1} left)', '{0} (متبقٍّ {1})'], ['tendered {0}', 'المستلم {0}'], ['{0} chart', 'رسم {0}'], ['Counted {0}', 'المعدود {0}'], ['Barcode {0}', 'باركود {0}'], ['{0} potential gross (incl. tax)', '{0} ربح إجمالي محتمل (شامل الضريبة)'], ['{0} refunds', 'مرتجعات {0}'],
    ['{0} signed in', '{0} سجّل الدخول'], ['{0} locked the register', '{0} قفل نقطة البيع'],
    ['Sun {0}', 'أحد {0}'], ['Mon {0}', 'اثنين {0}'], ['Tue {0}', 'ثلاثاء {0}'], ['Wed {0}', 'أربعاء {0}'], ['Thu {0}', 'خميس {0}'], ['Fri {0}', 'جمعة {0}'], ['Sat {0}', 'سبت {0}'],
    ['{0} in stock', '{0} في المخزون'], ['{0} left', 'متبقٍّ {0}'], ['Show more ({0} left)', 'عرض المزيد (متبقٍّ {0})'], ['+{0} on order', '+{0} قيد الطلب'], ['{0} on order', '{0} قيد الطلب'],
    ['{0} returned', 'أُرجع {0}'], ['Returned: {0}', 'المُرجَع: {0}'], ['{0} receipts', '{0} إيصال'], ['{0} item(s)', '{0} قطعة'], ['{0} pts = {1}', '{0} نقطة = {1}'], ['{0} pts', '{0} نقطة'], ['{0} off', 'خصم {0}'],
    ['Held ({0})', 'المعلّقة ({0})'], ['Remaining {0}', 'المتبقي {0}'], ['Sale {0} complete', 'اكتملت عملية البيع {0}'], ['{0} loyalty points earned.', 'تم كسب {0} نقطة ولاء.'], ['{0} will earn about {1} points.', 'سيكسب {0} حوالي {1} نقطة.'],
    ['Paid {0}', 'مدفوع {0}'], ['Receipt {0}', 'إيصال {0}'], ['Cashier: {0}', 'الكاشير: {0}'], ['IMEI/SN {0}', 'IMEI/الرقم التسلسلي {0}'], ['Warranty {0} months', 'كفالة {0} شهر'], ['Warranty {0} month', 'كفالة {0} شهر'],
    ['Sales tax {0}%', 'ضريبة المبيعات {0}%'], ['Sales tax ({0}%)', 'ضريبة المبيعات ({0}%)'], ['Tax {0}%', 'الضريبة {0}%'], ['Output tax {0}%', 'ضريبة المخرجات {0}%'], ['Tel {0}', 'هاتف {0}'], ['Refund {0}', 'استرداد {0}'],
    ['Points earned {0}', 'النقاط المكتسبة {0}'], ['Balance {0} pts', 'الرصيد {0} نقطة'], ['Credit {0}', 'الرصيد {0}'], ['Trade-in: {0} ({1}) {2}', 'استبدال: {0} ({1}) {2}'], ['Trade-in: {0}', 'استبدال: {0}'],
    ['Grade {0}', 'الدرجة {0}'], ['Repair {0} — {1}', 'صيانة {0} — {1}'], ['deposit {0} paid', 'عربون {0} مدفوع'], ['{0} each', '{0} للقطعة'], ['discount {0}', 'خصم {0}'], ['{0}-month warranty', 'كفالة {0} شهر'],
    ['cost {0}', 'التكلفة {0}'], ['List price {0}', 'السعر الأصلي {0}'], ['Line total {0}', 'إجمالي السطر {0}'], ['Before discount {0}', 'قبل الخصم {0}'], ['Suggested {0}', 'المقترح {0}'],
    ['Suggested offer ≈ {0} for grade {1}. The device joins stock at the value you enter.', 'العرض المقترح ≈ {0} للدرجة {1}. يدخل الجهاز المخزون بالقيمة التي تُدخلها.'], ['Approved by {0}', 'وافق عليه {0}'],
    ['{0} of {1} returnable', 'يمكن إرجاع {0} من {1}'], ['{0} — already returned', '{0} — أُرجع بالكامل'], ['Return items — {0}', 'إرجاع أصناف — {0}'], ['Refunded {0} by {1}.', 'تم استرداد {0} عبر {1}.'],
    ['{0} sold', '{0} مبيعات'], ['{0} refunded', '{0} مسترد'], ['{0} products', '{0} منتج'], ['{0} units on hand', '{0} قطعة متوفرة'], ['{0} at cost', '{0} بسعر التكلفة'], ['{0} at retail', '{0} بسعر البيع'],
    ['Good morning, {0}', 'صباح الخير يا {0}'], ['Good afternoon, {0}', 'مساء الخير يا {0}'], ['Good evening, {0}', 'مساء الخير يا {0}'], ['Shift open since {0}', 'الوردية مفتوحة منذ {0}'], ['avg basket {0}', 'متوسط السلة {0}'],
    ['{0}% margin', 'هامش {0}%'], ['{0} items this week', '{0} قطعة هذا الأسبوع'], ['{0} revenue', 'إيرادات {0}'], ['{0} →', '← {0}'],
    ['Today is {0}% ahead of your average {1} at this hour ({2}).', 'اليوم متقدم بنسبة {0}% عن متوسط يوم {1} في هذه الساعة ({2}).'], ['Today is {0}% behind your average {1} at this hour ({2}).', 'اليوم متأخر بنسبة {0}% عن متوسط يوم {1} في هذه الساعة ({2}).'],
    ['{0} is out of stock and sells ~{1}/week. {2} item(s) need reordering.', 'نفد {0} من المخزون ويُباع منه ~{1} أسبوعيًا. {2} صنف بحاجة لإعادة الطلب.'],
    ['{0} will run out in ~{1} day(s) at the current pace. Suggested reorder: {2}.', 'سينفد {0} خلال ~{1} يوم بالوتيرة الحالية. الكمية المقترحة لإعادة الطلب: {2}.'],
    ['{0}% of phone sales in the last 30 days included a screen protector or case. {1}', '{0}% من مبيعات الهواتف في آخر 30 يومًا تضمنت واقي شاشة أو غطاء. {1}'],
    ["{0} product(s) haven't sold in 30 days, tying up {1} at cost — e.g. {2}. Consider a bundle or promotion.", '{0} منتج لم يُبع خلال 30 يومًا، بقيمة {1} بسعر التكلفة — مثل {2}. فكّر في عرض أو حزمة.'],
    ["{0} product(s) haven't sold in 30 days — e.g. {1}. Consider a bundle or promotion.", '{0} منتج لم يُبع خلال 30 يومًا — مثل {1}. فكّر في عرض أو حزمة.'],
    ['Top earner this week: {0} with {1} in sales.', 'الأعلى دخلًا هذا الأسبوع: {0} بمبيعات {1}.'],
    ['Busiest slot over the last 4 weeks: {0} {1}:00–{2}:00. Plan two people on the counter then.', 'أكثر الأوقات ازدحامًا في آخر 4 أسابيع: {0} {1}:00–{2}:00. خطط لوجود شخصين على الكاونتر حينها.'],
    ['{0} repair(s) are past their promised date. {1} device(s) are ready — message the customer to collect.', '{0} صيانة تجاوزت موعدها. {1} جهاز جاهز — راسل العميل للاستلام.'],
    ['{0} repair(s) are past their promised date. ', '{0} صيانة تجاوزت موعدها.'], ['{0} repair(s) are past their promised date.', '{0} صيانة تجاوزت موعدها.'],
    ['{0} device(s) are ready — message the customer to collect.', '{0} جهاز جاهز — راسل العميل للاستلام.'],
    ['{0} needs a manager', '{0} يتطلب صلاحية مدير'], ['Open {0}', 'فتح {0}'], ['Welcome, {0}.', 'أهلًا {0}.'], ['Synced {0}', 'تمت المزامنة {0}'], ['{0} to send', '{0} بانتظار الإرسال'],
    ['Last {0} days', 'آخر {0} يومًا'], ['{0} discounts', 'خصومات {0}'], ['avg {0}', 'متوسط {0}'], ['Sales tax summary — {0}', 'ملخص ضريبة المبيعات — {0}'], ['Dead stock — no sales in 30 days ({0})', 'مخزون راكد — بلا مبيعات خلال 30 يومًا ({0})'],
    ['Prices include tax. Figures are for bookkeeping guidance; confirm filings with your accountant.', 'الأسعار شاملة الضريبة. الأرقام للاسترشاد المحاسبي؛ راجع الإقرارات مع محاسبك.'],
    ['Prices exclude tax. Figures are for bookkeeping guidance; confirm filings with your accountant.', 'الأسعار غير شاملة الضريبة. الأرقام للاسترشاد المحاسبي؛ راجع الإقرارات مع محاسبك.'],
    ['SKU {0}', 'الرمز {0}'], ['{0} in 90 days', '{0} خلال 90 يومًا'], ['{0} per week', '{0} أسبوعيًا'], ['reorder at {0}', 'إعادة الطلب عند {0}'], ['{0} months', '{0} شهر'],
    ['Add units — {0}', 'إضافة قطع — {0}'], ['Adjust stock — {0}', 'تسوية المخزون — {0}'], ['Adjust stock of {0}', 'تسوية مخزون {0}'], ['Edit {0}', 'تعديل {0}'], ['New quantity on hand (now {0})', 'الكمية المتوفرة الجديدة (حاليًا {0})'],
    ['{0} unit(s) added.', 'تمت إضافة {0} قطعة.'], ['Stock increased by {0}.', 'زاد المخزون بمقدار {0}.'], ['Stock reduced by {0}.', 'نقص المخزون بمقدار {0}.'], ['Mark {0} as {1}', 'تعليم {0} كـ {1}'],
    ['Warranty until {0}', 'الكفالة حتى {0}'], ['Warranty expired {0}', 'انتهت الكفالة {0}'], ['Warranty to {0}', 'الكفالة حتى {0}'], ['po {0}', 'أمر شراء {0}'],
    ['{0} variance(s)', '{0} فرق'], ['Count applied — {0} item(s) corrected.', 'تم اعتماد الجرد — صُحح {0} صنف.'], ['{0} / {1} scanned', 'تم مسح {0} / {1}'],
    ['{0} units', '{0} قطعة'], ['{0} line(s)', '{0} سطر'], ['Created {0}', 'أُنشئ {0}'], ['expected {0}', 'متوقع {0}'], ['Receive {0}', 'استلام {0}'], ['Received (of {0})', 'المستلم (من {0})'],
    ['{0} IMEI(s), one per line', '{0} رقم IMEI، رقم في كل سطر'], ['{0} draft purchase order(s) created.', 'تم إنشاء {0} أمر شراء مسودة.'], ['Include {0}', 'تضمين {0}'], ['{0} d', '{0} يوم'],
    ['Suggestions use the last 30 days of sales, a {0}-day supplier lead time and {1} days of cover, minus what is already on order. Adjust quantities and create draft POs grouped by supplier in one click.', 'تعتمد الاقتراحات على مبيعات آخر 30 يومًا، ومدة توريد {0} أيام، وتغطية {1} يومًا، مطروحًا منها ما هو قيد الطلب. عدّل الكميات وأنشئ أوامر شراء مسودة مجمعة حسب المورّد بنقرة واحدة.'],
    ['Note: {0}', 'ملاحظة: {0}'], ['{0} customers', '{0} عميل'], ['{0} loyalty points outstanding', '{0} نقطة ولاء مستحقة'], ['customer since {0}', 'عميل منذ {0}'], ['last {0}', 'آخر زيارة {0}'], ['worth {0}', 'بقيمة {0}'],
    ['Devices & warranties ({0})', 'الأجهزة والكفالات ({0})'], ['Store credit — {0}', 'رصيد المتجر — {0}'], ['Amount (+ add / − remove), now {0}', 'المبلغ (+ إضافة / − خصم)، حاليًا {0}'],
    ['{0} open ticket(s)', '{0} تذكرة مفتوحة'], ['{0} ready for pickup', '{0} جاهز للاستلام'], ['due {0}', 'الموعد {0}'], ['Check in — {0}', 'استلام — {0}'], ['Ticket {0} created.', 'تم إنشاء التذكرة {0}.'], ['checked in {0}', 'استُلم {0}'],
    ['Problem: {0}', 'المشكلة: {0}'], ['Condition: {0}', 'الحالة: {0}'], ['Left: {0}', 'المتروك: {0}'], ['Remember to return the {0} deposit (record it as Cash out).', 'تذكّر إرجاع العربون {0} (سجّله كإخراج نقد).'],
    ['Opened {0} by {1}', 'فُتحت {0} بواسطة {1}'], ['Expected in drawer: {0}', 'المتوقع في الدرج: {0}'], ['Z-report · {0}', 'تقرير Z · {0}'], ['{0} fils', '{0} فلس'], ['{0} JD', '{0} دينار'], ['Variance {0}', 'الفرق {0}'], ['Printed {0}', 'طُبع {0}'],
    ['Opening float ({0})', 'الرصيد الافتتاحي ({0})'], ['Amount ({0})', 'المبلغ ({0})'], ['Value ({0})', 'القيمة ({0})'], ['Cost ({0})', 'التكلفة ({0})'], ['Selling price ({0})', 'سعر البيع ({0})'], ['Estimate ({0})', 'التقدير ({0})'], ['Price paid ({0})', 'المبلغ المدفوع ({0})'],
    ['Cash payout of {0}', 'صرف نقدي بقيمة {0}'], ['Close the shift with a {0} variance', 'إغلاق الوردية بفرق {0}'],
    ['Everything (products, IMEIs, sales, customers, shifts, settings) is stored in this browser — currently {0} KB. Download a backup regularly and keep it safe.', 'كل شيء (المنتجات وأرقام IMEI والمبيعات والعملاء والورديات والإعدادات) مخزن في هذا المتصفح — حاليًا {0} كيلوبايت. نزّل نسخة احتياطية بانتظام واحفظها في مكان آمن.'],
    ['All current data will be replaced by the backup from {0}.', 'ستُستبدل كل البيانات الحالية بالنسخة الاحتياطية من {0}.'],
    ['Type the shop name (“{0}”) to confirm. This cannot be undone.', 'اكتب اسم المتجر («{0}») للتأكيد. لا يمكن التراجع عن ذلك.'],
    ['This till’s data ({0} products, {1} sales) is uploaded to the cloud and this till switches to it.', 'تُرفع بيانات هذا الكاشير ({0} منتج، {1} عملية بيع) إلى السحابة وينتقل إليها.'],
    ['Connected to “{0}”. Sign in with your shop PIN.', 'تم الاتصال بـ «{0}». سجّل الدخول برمز المتجر.'], ['{0} change(s) haven’t reached the cloud and will be lost on this till.', '{0} تغيير لم يصل إلى السحابة وسيضيع من هذا الكاشير.'],
    ['Shop created but the upload did not finish ({0}). It will retry automatically.', 'تم إنشاء المتجر لكن الرفع لم يكتمل ({0}). ستتم إعادة المحاولة تلقائيًا.'], ['Cloud error ({0}).', 'خطأ في السحابة ({0}).'],
    ['Go to {0}', 'الانتقال إلى {0}'], ['Product · {0} in stock', 'منتج · {0} في المخزون'], ['Customer · {0}', 'عميل · {0}'], ['Sale · {0}', 'بيع · {0}'], ['Repair · {0}', 'صيانة · {0}'], ['IMEI {0} — {1}', 'IMEI {0} — {1}'],
    ['{0} is required.', '{0} مطلوب.'], ['{0} min ago', 'منذ {0} دقيقة'], ['{0} h ago', 'منذ {0} ساعة'], ['{0} d ago', 'منذ {0} يوم'],
    ['Only {0} × {1} in stock.', 'المتوفر من {1}: {0} فقط.'], ['Select {0} IMEI/serial number(s) for {1}.', 'اختر {0} رقم IMEI / تسلسلي لـ {1}.'], ['Unit {0} of {1} is no longer in stock.', 'القطعة {0} من {1} لم تعد في المخزون.'],
    ['Enter {0} IMEI/serial number(s) for {1}.', 'أدخل {0} رقم IMEI / تسلسلي لـ {1}.'], ['IMEI/serial {0} is already in the system.', 'رقم IMEI/التسلسلي {0} موجود في النظام.'], ['IMEI/serial {0} is not in the system.', 'رقم IMEI/التسلسلي {0} غير موجود في النظام.'],
    ['SKU or barcode already used by {0}.', 'الرمز أو الباركود مستخدم بالفعل لـ {0}.'], ['Select which {0} unit(s) are being returned.', 'اختر قطع {0} التي يتم إرجاعها.'], ['No {0} units left in stock.', 'لم يتبقَّ من {0} أي قطعة في المخزون.'],
    ['{0} is archived.', '{0} مؤرشف.'], ['Added {0}', 'تمت إضافة {0}'], ['IMEI {0} is {1}.', 'رقم IMEI {0} حالته: {1}.'], ['Scanned {0} — no match.', 'تم مسح {0} — لا تطابق.'],
    ['Trade-in value ({0}) is more than the sale total. Lower the value or add items.', 'قيمة الاستبدال ({0}) أكبر من إجمالي العملية. خفّض القيمة أو أضف أصنافًا.'],
    ['Discount of {0}% on {1}', 'خصم {0}% على {1}'], ['Sale discount of {0}%', 'خصم {0}% على العملية'], ['Change {0} price to {1}', 'تغيير سعر {0} إلى {1}'], ['{0} needs a manager or owner PIN.', '{0} يتطلب رمز مدير أو مالك.'],
    ['Bought — {0} is now in stock.', 'تم الشراء — {0} أصبح في المخزون.'], ['{0} product(s) — set how many labels each', '{0} منتج — حدد عدد الملصقات لكل منها'],
    ['{0} unit(s) in stock — pick the exact device you are handing over', '{0} قطعة في المخزون — اختر الجهاز الذي تسلّمه بالضبط'], ['Count by {0}', 'جرد بواسطة {0}'],
    ['{0} · Signal POS', '{0} · Signal POS'], ['Rami approved: {0}', 'وافق رامي: {0}'], ['{0} approved: {1}', 'وافق {0}: {1}']
  ];

  /* ---------- engine ---------- */
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const SEPS = [' · ', ' — ', ' → ', ' / ', ' + '];
  const PATS = P.map(([en, ar]) => {
    const parts = en.split(/(\{\d\})/); let re = '^';
    const order = [];
    parts.forEach((p) => { const m = p.match(/^\{(\d)\}$/); if (m) { order.push(+m[1]); re += '(.+?)'; } else re += esc(p); });
    return { re: new RegExp(re + '$'), order, ar, lit: en.replace(/\{\d\}/g, '').length, seps: SEPS.filter((x) => en.includes(x)) };
  }).sort((a, b) => b.lit - a.lit); // most specific pattern first
  const cache = new Map();
  const LATIN = /[A-Za-z]/;
  // shop data (product & supplier names) is never translated: it is swapped for tokens first
  let guard = null, guardKey = '';
  function names() {
    const db = window.POS && window.POS.db; if (!db) return null;
    const key = `${db.products.length}|${db.suppliers.length}|${db.updated}`;
    if (key !== guardKey) {
      guardKey = key; cache.clear();
      const list = [...new Set([...db.products.map((p) => p.name), ...db.suppliers.map((s) => s.name), db.settings.shopName].filter((x) => x && LATIN.test(x)))].sort((a, b) => b.length - a.length);
      guard = list.length ? { re: new RegExp(list.map(esc).join('|'), 'g'), list } : null;
    }
    return guard;
  }
  function core(s, depth) {
    if (Object.prototype.hasOwnProperty.call(D, s)) return D[s];
    const has = SEPS.filter((x) => s.includes(x));
    for (const p of PATS) {
      if (has.some((x) => !p.seps.includes(x))) continue; // a compound line is split before short patterns apply
      const m = s.match(p.re); if (!m) continue;
      const vals = {}; p.order.forEach((n, i) => { vals[n] = depth < 3 ? tr(m[i + 1], depth + 1) : m[i + 1]; });
      return p.ar.replace(/\{(\d)\}/g, (_, n) => vals[n]);
    }
    for (const sep of SEPS) {
      if (s.includes(sep)) { const parts = s.split(sep); const out = parts.map((x) => tr(x, depth + 1)); if (out.some((x, i) => x !== parts[i])) return out.join(sep === ' → ' ? ' ← ' : sep); }
    }
    const c = s.indexOf(': ');
    if (c > 0 && c < 40) { const k = s.slice(0, c); const tk = tr(k, depth + 1); if (tk !== k) return `${tk}: ${tr(s.slice(c + 2), depth + 1)}`; }
    return null;
  }
  function tr(s, depth = 0) {
    if (!AR || s == null) return s;
    s = String(s);
    if (!LATIN.test(s) || s.length > 400) return s;
    const g = depth === 0 ? names() : null;
    if (cache.has(s)) return cache.get(s);
    // swap protected names for tokens (no Latin letters) so patterns treat them as opaque values
    let work = s; const kept = [];
    if (g) work = s.replace(g.re, (x) => { kept.push(x); return `⁣${kept.length - 1}⁣`; });
    if (kept.length && !LATIN.test(work)) { cache.set(s, s); return s; }
    const m = work.match(/^([\s·—/+]*)([\s\S]*?)([\s·—:/+]*)$/);
    const lead = m[1], body = m[2], trail = m[3];
    let out = s;
    if (body) { const t = core(body, depth); if (t != null) out = (lead + t + trail).replace(/⁣(\d+)⁣/g, (_, i) => kept[+i]); }
    if (cache.size > 20000) cache.clear();
    cache.set(s, out); return out;
  }

  /* ---------- DOM translation ---------- */
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  function translateTree(root) {
    if (root.nodeType === 3) { const p = root.parentElement; if (p && !SKIP.has(p.tagName) && !p.closest('[translate="no"]')) { const t = tr(root.nodeValue); if (t !== root.nodeValue) root.nodeValue = t; } return; }
    if (root.nodeType !== 1 || root.getAttribute('translate') === 'no') return;
    ATTRS.forEach((a) => { const v = root.getAttribute(a); if (v) { const t = tr(v); if (t !== v) root.setAttribute(a, t); } });
    if (SKIP.has(root.tagName)) return;
    root.querySelectorAll('textarea[placeholder]').forEach((n) => { const v = n.getAttribute('placeholder'); const t = tr(v); if (t !== v) n.setAttribute('placeholder', t); });
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (n.nodeType === 1 && (SKIP.has(n.tagName) || n.getAttribute('translate') === 'no') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    let n; while ((n = w.nextNode())) {
      if (n.nodeType === 3) { const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
      else ATTRS.forEach((a) => { const v = n.getAttribute(a); if (v) { const t = tr(v); if (t !== v) n.setAttribute(a, t); } });
    }
  }

  /* ---------- locale-aware formatting ---------- */
  const LOC = AR ? 'ar-JO-u-nu-latn' : 'en-GB';
  if (AR) {
    Kit.fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(d).toLocaleDateString(LOC, opts);
    Kit.timeAgo = (d) => {
      const s = (Date.now() - new Date(d).getTime()) / 1000;
      if (s < 60) return 'الآن'; if (s < 3600) return `منذ ${Math.floor(s / 60)} دقيقة`;
      if (s < 86400) return `منذ ${Math.floor(s / 3600)} ساعة`; if (s < 604800) return `منذ ${Math.floor(s / 86400)} يوم`;
      return Kit.fmtDate(d);
    };
    document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl';
    new MutationObserver((list) => { for (const m of list) m.addedNodes.forEach(translateTree); }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => translateTree(document.documentElement));
  }

  function setLang(l) { PREF.set('lang', l); location.reload(); }
  // language switch in the shared app bar
  document.addEventListener('DOMContentLoaded', () => {
    const bar = document.querySelector('.appbar-in'); const theme = bar && bar.querySelector('[data-theme-toggle]');
    if (!bar) return;
    const b = Kit.el('button', { class: 'btn btn-ghost btn-sm lang-btn', type: 'button', translate: 'no', title: AR ? 'Switch to English' : 'التبديل إلى العربية', 'aria-label': AR ? 'Switch to English' : 'التبديل إلى العربية', lang: AR ? 'en' : 'ar', onclick: () => setLang(AR ? 'en' : 'ar') }, AR ? 'English' : 'العربية');
    bar.insertBefore(b, theme || null);
  });

  window.I18N = { lang, isAr: AR, loc: () => LOC, t: tr, setLang, translateTree };
})();
