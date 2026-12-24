const userModel = require('../../DB/models/userModel')
const apiFeatures = require('../utils/apiFeatures')
const asyncHandler = require('express-async-handler')
const jwt = require('jsonwebtoken')
const bookingModel = require('../../DB/models/bookingModel')
const notificationModel = require('../../DB/models/notificationModel')
const mongoose = require('mongoose')
const { settleLoyalty } = require('../services/loyaltyService')
const matchModel = require('../../DB/models/matchModel')
const reviewModel = require('../../DB/models/reviewModel')
const tournamentRequestModel = require('../../DB/models/tournamentRequestModel')

// @desc    Get all users
// @route   GET /api/users
// @access  Private
const getAllUsers = asyncHandler(async (req, res) => {
    const mongooseQuery = userModel.find()
    const features = new apiFeatures(req.query, mongooseQuery)
    .search()
    .filter()
    .sort()
    .limitFields()
    .paginate()

    const users = await features.mongooseQuery
    // const users = await userModel.find({})
    res.status(200).json({ status: 'success', message:'Users fetched successfully', totalElements: users.length, data: users }) 
})

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  public
const getUserById = asyncHandler(async (req, res) => {
    const {id} = req.params
    const user = await userModel.findById(id)
    user ? res.status(200).json({ status: 'success', message:'User fetched successfully', data: user }) : res.status(404).json({ status: 'fail', message: 'User not found' })    
})

// @desc    Create a new user
// @route   POST /api/users
// @access  Private
const createUser = asyncHandler(async (req, res) => {
    const {first_name, last_name, username, email, position, level, gender, date_of_birth, phone, password,role} = req.body  
    if(!first_name && !last_name && !username && !email && !position && !level && !gender && !date_of_birth && !phone){
        return res.status(400).json({ status: 'fail', message: 'All fields are required' })
    }
    if(role === 'admin'){
        req.body.isVerified = true
    }
    const newUser = await userModel.create({first_name, last_name, username, email, position, level, gender, date_of_birth, phone, password, role})   
    newUser ? res.status(201).json({ status: 'success', msg: 'User created successfully', data: newUser }) : res.status(400).json({ status: 'fail', message: 'User not created' })    
})

// @desc    Update user by ID
// @route   PUT /api/users/:id
// @access  Private
const updateUserById = asyncHandler(async (req, res) => {
    const {id} = req.params
    const {first_name, last_name, username, email, position, level, gender, date_of_birth, phone} = req.body

    const fields = {first_name, last_name, username, email, position, level, gender, date_of_birth}
    const update = { $set: fields }

    if (phone !== undefined) {
        if (typeof phone === 'string' && phone.trim() !== '') {
            update.$set.phone = phone.trim()
        } else {
            // empty phone = remove it (keeps the sparse unique index happy)
            update.$unset = { phone: '' }
        }
    }

    const user = await userModel.findByIdAndUpdate(id, update, {new: true})
    user ? res.status(200).json({ status: 'success', message:'User updated successfully', data: user }) : res.status(404).json({ status: 'fail', message: 'User not found' })
}) 

// @desc    Delete user by ID
// @route   DELETE /api/users/:id
// @access  Private
const deleteUserById = asyncHandler(async (req, res) => {
    const {id} = req.params
    const user = await userModel.findByIdAndDelete(id)
    user ? res.status(200).json({ status: 'success', message:'User deleted successfully'}) : res.status(404).json({ status: 'fail', message: 'User not found' })    
})

// @desc    Verify user account
// @route   PATCH /api/users/verify/:id
// @access  Private
const verifyUser = asyncHandler(async (req, res) => {
    const {id} = req.params
    const user = await userModel.findById(id)    
    if (!user) {
        return res.status(404).json({status:'fail', message:'User not found'})
    }
    user.isVerified = true
    await user.save()
    res.status(200).json({ status: 'success', message:'User verified successfully', data: user })
})

// @desc    Suspend or Unsuspend user account
// @route   PUT /api/users/suspend/:id
// @access  Private
const suspendUser = asyncHandler(async (req, res) => {
    const {id} = req.params
    const user = await userModel.findById(id)
    if(!user){
        return res.status(404).json({status:'fail', message:'User not found'})
    }
    user.isSuspended = !user.isSuspended
    await user.save()
    res.status(200).json({ status: 'success', message: `User ${user.isSuspended ? 'suspended' : 'unsuspended'} successfully`, data: user })
})


// ===================================================
// logged user operations
// ==================================================

// @desc    Get logged user profile
// @route   GET /api/users/profile
// @access  Private
const getUserProfile = asyncHandler(async (req,res)=>{
    const bookingsCount = await settleLoyalty(req.user.id)

    const user = await userModel
        .findById(req.user.id)
        .select('-password -refreshToken -fcmTokens -passwordResetCode -passwordResetCodeExpires -passwordResetCodeVerified')

    if (!user) {
        return res.status(404).json({ status: 'fail', message: 'User not found' })
    }

    res.status(200).json({
        status: 'success',
        message: 'Profile retrieved successfully',
        data: { ...user.toObject(), bookingsCount }
    })
})

// @desc    Update logged user profile
// @route   PUT /api/users/profile
// @access  Private
const updateUserProfile = asyncHandler(async (req,res)=>{
    req.params.id = req.user.id
    updateUserById(req,res)
})

// @desc    Change logged user password
// @route   PUT /api/users/change-password
// @access  Private
const changeUserPassword = asyncHandler(async (req,res)=>{
    const {id} = req.user
    const {newPassword} = req.body

    if(newPassword.length < 6){
        return  res.status(400).json({status:'fail',message:'Password must be at least 6 characters'})
    }
    const user = await userModel.findById(id)
    user.password = newPassword
    user.passwordChangedAt = Date.now()
    await user.save()

    const token = jwt.sign({id:user._id},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN})
    const {password:Pass, ...others} = user._doc
    const cookieOptions = {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    }
    res.cookie('token',token,cookieOptions).status(200).json({status:'success',message:'Password changed successfully',data: others,token})
})


// @desc    Delete logged user account
// @route   DELETE /api/users/delete-profile
// @access  Private
// @desc    Delete logged user account
// @route   DELETE /api/users/delete-profile
// @access  Private
const deleteUserProfile = asyncHandler(async (req, res) => {
    const userId = req.user.id

    // 1) Matches created by this user (they belong to bookings that are being deleted)
    await matchModel.deleteMany({ createdBy: userId })

    // 2) Remove the user from matches they joined
    await matchModel.updateMany(
        { $or: [{ participants: userId }, { waitingList: userId }] },
        { $pull: { participants: userId, waitingList: userId } }
    )

    // 3) Reviews: delete, then recalculate ratings for the affected courts
    const userReviews = await reviewModel.find({ user: userId }).select('courtId')
    const affectedCourts = [...new Set(userReviews.map(r => r.courtId.toString()))]
    await reviewModel.deleteMany({ user: userId })
    for (const courtId of affectedCourts) {
        await reviewModel.calcAverageRatings(new mongoose.Types.ObjectId(courtId))
    }

    // 4) Tournament requests
    await tournamentRequestModel.deleteMany({ user: userId })

    // 5) Bookings and notifications
    await bookingModel.deleteMany({ user: userId })
    await notificationModel.deleteMany({ userId })

    // 6) The account itself
    const user = await userModel.findByIdAndDelete(userId)
    if (!user) {
        return res.status(404).json({ status: 'fail', message: 'User not found' })
    }

    return res
        .cookie('token', '', { expires: new Date(0) })
        .cookie('refreshToken', '', { expires: new Date(0) })
        .status(200)
        .json({ status: 'success', message: 'Account deleted successfully' })
})


module.exports = {
    getAllUsers,
    getUserById,
    createUser,
    updateUserById,
    deleteUserById,
    verifyUser,
    suspendUser,
    getUserProfile,
    updateUserProfile,
    changeUserPassword,
    deleteUserProfile
}s