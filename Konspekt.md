# Flyra — o'rganish uchun konspekt

## Bir qarashda

| Qatlam | Papka | Bir gapda |
|---|---|---|
| Router | `src/router.ts`, `src/router-admin.ts` | Qaysi manzil qaysi controllerga borishini aytadi |
| Controller | `src/controllers` | So'rovni oladi, javob qaytaradi |
| Service | `src/models` | Asosiy mantiq shu yerda |
| Schema | `src/schema` | Bazadagi ma'lumot shakli |
| Libs | `src/libs` | Enum, type, xatolar, rasm yuklash |
| Admin | `src/views`, `src/public` | EJS sahifalar |

## O'qish tartibi (commitlar bo'yicha)

1. Setup: `server.ts` -> `app.ts`
2. Member: `Member.model.ts` -> `Member.service.ts` -> `member.controller.ts` -> `router.ts`
3. Admin: `agency.controller.ts` -> `router-admin.ts` -> `views`
4. Flight: `Flight.model.ts` -> `Flight.service.ts` -> `flight.controller.ts`
5. Booking: `Booking.model.ts` -> `Booking.service.ts` -> `booking.controller.ts`

Har bir commitdagi o'zgarishni ko'rish: `git log --oneline`, keyin `git show <kod>`.

## Burak'dan nima yangi

| Mavzu | Nega kerak |
|---|---|
| O'rin band qilish | `findOneAndUpdate` + `$gte` + `$inc`: ikki kishi oxirgi o'rinni birga ololmaydi |
| Narx bazadan | Foydalanuvchi narxni o'zgartirib yuborolmaydi |
| Status tartibi | `NEXT_STATUS`: bekor qilingan buyurtma qayta to'lanmaydi |
| Ruxsat etilgan maydonlar | User o'zini admin qila olmaydi, ball qo'sha olmaydi |
| Vaqt | Reys vaqtlari Koreya vaqtida (`+09:00`) kiritiladi |
| Yo'lovchilar | `libs/utils/passenger.ts`: pasport, yosh, muddat qoidalari bitta joyda |
| PNR | `makeBookingCode`: takrorlansa (`11000` xato) qayta urinadi |
| To'lov muddati | `cancelExpiredBookings`: har daqiqada to'lanmagan bronni bekor qiladi |
| Like | `Like.service.ts`: View naqshi kabi, bitta user bitta reysga bitta like (unique index) |
| To'lov | `payBooking`: faqat PAUSE bron, muddat o'tmagan; karta raqami serverga kelmaydi |
| Pul qaytarish | `countRefund`: 24 soatdan ko'p qolsa to'liq, kam qolsa 50%, servis to'lovi qaytmaydi |
| E-ticket | `issueTicketNumbers`: to'lovdan keyin `FL7K2Q-01` |

## O'zingni tekshir

1. So'rov routerdan bazagacha qanday yo'l bosadi?
2. Nega `memberType` clientdan olinmaydi?
3. Booking yaratishda o'rin yetmasa, oldin band qilingan o'rinlar nima bo'ladi?
4. Nega yo'lovchilar o'rin band qilishdan OLDIN tekshiriladi?
5. Xalqaro reysda pasport muddati nega 6 oy ko'proq bo'lishi kerak?
