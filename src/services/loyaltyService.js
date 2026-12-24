const bookingModel = require('../../DB/models/bookingModel')
const userModel = require('../../DB/models/userModel')

const POINTS_PER_100_EGP = 20
const TIME_ZONE = 'Africa/Cairo'

const cairoFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit'
})

const cairoParts = (date) =>
    Object.fromEntries(cairoFormat.formatToParts(date).map(p => [p.type, Number(p.value)]))

const toMinutes = (time) => {
    const [h, m] = time.split(':').map(Number)
    return h * 60 + m
}

// وقت نهاية آخر slot في الحجز بتوقيت مصر
const bookingEnd = (booking) => {
    const day = cairoParts(booking.bookingDate)

    const ends = booking.timeSlots.map(slot => {
        const end = toMinutes(slot.endTime)
        // slot بيعدي نص الليل
        return end <= toMinutes(slot.startTime) ? end + 24 * 60 : end
    })
    // لو الـ slots اتمسحت، نعتبر الحجز خلص آخر اليوم
    const minutes = ends.length ? Math.max(...ends) : 24 * 60

    const wallClock = Date.UTC(day.year, day.month - 1, day.day, 0, minutes)
    const p = cairoParts(new Date(wallClock))
    const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - wallClock

    return new Date(wallClock - offset)
}

// يضيف نقط الحجوزات المكتملة اللي لسه متحسبتش، ويرجع عدد الحجوزات المكتملة
const settleLoyalty = async (userId) => {
    const confirmed = await bookingModel
        .find({ user: userId, status: 'confirmed' })
        .select('bookingDate timeSlots pointsAwarded')
        .populate({ path: 'timeSlots', select: 'startTime endTime' })

    const now = new Date()
    const completed = confirmed.filter(booking => bookingEnd(booking) <= now)
    const pending = completed.filter(booking => !booking.pointsAwarded)

    for (const { _id } of pending) {
        // الشرط هنا بيمنع إن نفس الحجز يتحسب مرتين لو فيه requests في نفس الوقت
        const booking = await bookingModel.findOneAndUpdate(
            { _id, pointsAwarded: { $ne: true } },
            { pointsAwarded: true }
        )
        if (!booking) continue

        const points = Math.floor(booking.totalAmount / 100) * POINTS_PER_100_EGP
        await userModel.updateOne({ _id: userId }, { $inc: { bonusPoints: points } })
    }

    return completed.length
}

module.exports = { settleLoyalty, bookingEnd }