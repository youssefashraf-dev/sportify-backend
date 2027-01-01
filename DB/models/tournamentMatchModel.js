const mongoose = require('mongoose')

const tournamentMatchSchema = new mongoose.Schema({
    tournament: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tournament',
        required: true
    },

    round: {
        type: Number,
        required: true
    },

    matchNumber: {
        type: Number,
        required: true
    },

    teamA: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TournamentTeam',
        default: null
    },

    teamB: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TournamentTeam',
        default: null
    },

    scoreA: {
        type: Number,
        default: null
    },

    scoreB: {
        type: Number,
        default: null
    },

    winner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TournamentTeam',
        default: null
    },

    nextMatch: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TournamentMatch',
        default: null
    },

    status: {
        type: String,
        enum: ['pending', 'in_progress', 'completed'],
        default: 'pending'
    },

    scheduledDate: {
        type: Date,
        default: null
    }

}, { timestamps: true })

tournamentMatchSchema.index({ tournament: 1, round: 1, matchNumber: 1 }, { unique: true })

module.exports = mongoose.model('TournamentMatch', tournamentMatchSchema)
