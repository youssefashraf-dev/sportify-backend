const mongoose = require('mongoose')

const tournamentSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Tournament title is required'],
        minlength: [3, 'Tournament title must be at least 3 characters'],
        maxlength: [100, 'Tournament title must be less than 100 characters'],
    },

    description: {
        type: String,
        required: [true, 'Tournament description is required'],
        minlength: [10, 'Tournament description must be at least 10 characters'],
        maxlength: [1000, 'Tournament description must be less than 1000 characters'],
    },

    image: {
        type: String,
        default: ''
    },

    date: {
        type: Date,
        required: [true, 'Tournament date is required']
    },

    location: {
        type: String,
        required: [true, 'Tournament location is required']
    },

    price: {
        type: Number,
        required: [true, 'Tournament price is required'],
        min: [0, 'Tournament price cannot be negative']
    },
matchType: {
    type: String,
    enum: ['1 VS 1', '2 VS 2', '5 VS 5', '7 VS 7'],
    required: [true, 'Tournament match type is required']
},
    instructions: {
        type: String,
        required: [true, 'Tournament instructions are required'],
        minlength: [10, 'Tournament instructions must be at least 10 characters'],
        maxlength: [2000, 'Tournament instructions must be less than 2000 characters'],
    },

    maxTeams: {
        type: Number,
        default: 8,
        enum: [4, 8, 16, 32]
    },

    registrationDeadline: {
        type: Date,
        default: null
    },

    bracketGenerated: {
        type: Boolean,
        default: false
    },

    totalRounds: {
        type: Number,
        default: 0
    },

    currentRound: {
        type: Number,
        default: 0
    },

    champion: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TournamentTeam',
        default: null
    },

    status: {
        type: String,
        enum: ['registration', 'active', 'in_progress', 'completed', 'inactive'],
        default: 'registration'
    }

}, { timestamps: true })

module.exports = mongoose.model('Tournament', tournamentSchema)