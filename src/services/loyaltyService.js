const bookingModel = require('../../DB/models/bookingModel')
const userModel = require('../../DB/models/userModel')

const POINTS_PER_100_EGP = 20
// الحجز بيتحسب مكتمل بعد تاريخه بـ 36 ساعة (بيغطي المواعيد اللي بعد نص الليل وفرق التوقيت)
const COMPLETION_DELAY_MS = 36 * 60 * 60 * 1000

const completedFilter = (userId) => ({
    user: userId,
    status: 'confirmed',
    bookingDate: { $lt: new Date(Date.now() - COMPLETION_DELAY_MS) }
})

// يضيف نقط الحجوزات المكتملة اللي لسه متحسبتش، ويرجع عدد الحجوزات المكتملة
const settleLoyalty = async (userId) => {
    const pending = await bookingModel.find({
        ...completedFilter(userId),
        pointsAwarded: { $ne: true }
    }).select('_id')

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

    return bookingModel.countDocuments(completedFilter(userId))
}

module.exports = { settleLoyalty }
