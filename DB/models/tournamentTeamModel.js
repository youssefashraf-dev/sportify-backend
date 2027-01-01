const mongoose = require('mongoose')

const tournamentTeamSchema = new mongoose.Schema({
    tournament: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tournament',
        required: [true, 'Tournament is required']
    },

    name: {
        type: String,
        required: [true, 'Team name is required'],
        minlength: [2, 'Team name must be at least 2 characters'],
        maxlength: [50, 'Team name must be less than 50 characters'],
    },

    captain: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Team captain is required']
    },

    players: [{
        name: { type: String, required: true },
        phone: { type: String }
    }],

    paymentReceipt: {
        type: String
    },

    seed: {
        type: Number,
        default: null
    },

    status: {
        type: String,
        enum: ['pending', 'accepted', 'rejected', 'eliminated', 'champion'],
        default: 'pending'
    }

}, { timestamps: true })

tournamentTeamSchema.index({ tournament: 1, captain: 1 }, { unique: true })

module.exports = mongoose.model('TournamentTeam', tournamentTeamSchema)
