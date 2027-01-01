const TournamentTeam = require('../../DB/models/tournamentTeamModel')
const TournamentMatch = require('../../DB/models/tournamentMatchModel')
const Tournament = require('../../DB/models/tournamentModel')
const asyncHandler = require('express-async-handler')

// Register a team for a tournament
const registerTeam = asyncHandler(async (req, res) => {
    const { id } = req.params
    const { name, players } = req.body

    const tournament = await Tournament.findById(id)
    if (!tournament) {
        return res.status(404).json({ status: 'fail', message: 'Tournament not found' })
    }

    if (tournament.status !== 'registration') {
        return res.status(400).json({ status: 'fail', message: 'Registration is closed for this tournament' })
    }

    const acceptedTeams = await TournamentTeam.countDocuments({
        tournament: id,
        status: { $in: ['accepted', 'pending'] }
    })

    if (acceptedTeams >= tournament.maxTeams) {
        return res.status(400).json({ status: 'fail', message: 'Tournament is full' })
    }

    const existingTeam = await TournamentTeam.findOne({
        tournament: id,
        captain: req.user.id
    })

    if (existingTeam) {
        return res.status(400).json({ status: 'fail', message: 'You already registered a team for this tournament' })
    }

    let paymentReceipt = ''
    if (req.file) {
        paymentReceipt = req.file.path
    }

    const team = await TournamentTeam.create({
        tournament: id,
        name,
        captain: req.user.id,
        players: players ? JSON.parse(players) : [],
        paymentReceipt,
        status: 'pending'
    })

    res.status(201).json({
        status: 'success',
        message: 'Team registered successfully, pending admin approval',
        data: team
    })
})

// Get teams for a tournament
const getTournamentTeams = asyncHandler(async (req, res) => {
    const { id } = req.params
    const teams = await TournamentTeam.find({ tournament: id })
        .populate('captain', 'first_name last_name username phone')
        .sort('seed')

    res.status(200).json({
        status: 'success',
        totalElements: teams.length,
        data: teams
    })
})

// Admin: approve/reject a team
const updateTeamStatus = asyncHandler(async (req, res) => {
    const { teamId } = req.params
    const { status } = req.body

    if (!['accepted', 'rejected'].includes(status)) {
        return res.status(400).json({ status: 'fail', message: 'Invalid status' })
    }

    const team = await TournamentTeam.findByIdAndUpdate(
        teamId,
        { status },
        { new: true }
    )

    if (!team) {
        return res.status(404).json({ status: 'fail', message: 'Team not found' })
    }

    res.status(200).json({
        status: 'success',
        message: `Team ${status}`,
        data: team
    })
})

// Admin: generate bracket (shuffle accepted teams, create matches)
const generateBracket = asyncHandler(async (req, res) => {
    const { id } = req.params

    const tournament = await Tournament.findById(id)
    if (!tournament) {
        return res.status(404).json({ status: 'fail', message: 'Tournament not found' })
    }

    if (tournament.bracketGenerated) {
        return res.status(400).json({ status: 'fail', message: 'Bracket already generated' })
    }

    const acceptedTeams = await TournamentTeam.find({
        tournament: id,
        status: 'accepted'
    })

    if (acceptedTeams.length < 2) {
        return res.status(400).json({ status: 'fail', message: 'Need at least 2 accepted teams' })
    }

    // Shuffle teams randomly for fair draw
    const shuffled = acceptedTeams.sort(() => Math.random() - 0.5)

    // Assign seeds
    for (let i = 0; i < shuffled.length; i++) {
        shuffled[i].seed = i + 1
        await shuffled[i].save()
    }

    // Calculate bracket size (next power of 2)
    const bracketSize = Math.pow(2, Math.ceil(Math.log2(shuffled.length)))
    const totalRounds = Math.log2(bracketSize)

    // Create all matches for the bracket
    const allMatches = []

    // Create matches for each round
    for (let round = 1; round <= totalRounds; round++) {
        const matchesInRound = bracketSize / Math.pow(2, round)
        for (let m = 1; m <= matchesInRound; m++) {
            allMatches.push({
                tournament: id,
                round,
                matchNumber: m,
                teamA: null,
                teamB: null,
                status: 'pending'
            })
        }
    }

    const createdMatches = await TournamentMatch.insertMany(allMatches)

    // Link matches: winner of round N match M goes to round N+1 match ceil(M/2)
    for (const match of createdMatches) {
        if (match.round < totalRounds) {
            const nextMatchNumber = Math.ceil(match.matchNumber / 2)
            const nextMatch = createdMatches.find(
                m => m.round === match.round + 1 && m.matchNumber === nextMatchNumber
            )
            if (nextMatch) {
                match.nextMatch = nextMatch._id
                await match.save()
            }
        }
    }

    // Fill first round with teams
    const firstRoundMatches = createdMatches
        .filter(m => m.round === 1)
        .sort((a, b) => a.matchNumber - b.matchNumber)

    for (let i = 0; i < firstRoundMatches.length; i++) {
        const teamAIndex = i * 2
        const teamBIndex = i * 2 + 1

        firstRoundMatches[i].teamA = shuffled[teamAIndex]?._id || null
        firstRoundMatches[i].teamB = shuffled[teamBIndex]?._id || null

        // If only one team in this match (bye), auto-advance
        if (firstRoundMatches[i].teamA && !firstRoundMatches[i].teamB) {
            firstRoundMatches[i].winner = firstRoundMatches[i].teamA
            firstRoundMatches[i].status = 'completed'

            // Advance to next match
            if (firstRoundMatches[i].nextMatch) {
                const nextMatch = await TournamentMatch.findById(firstRoundMatches[i].nextMatch)
                if (nextMatch) {
                    if (!nextMatch.teamA) {
                        nextMatch.teamA = firstRoundMatches[i].teamA
                    } else {
                        nextMatch.teamB = firstRoundMatches[i].teamA
                    }
                    await nextMatch.save()
                }
            }
        }

        await firstRoundMatches[i].save()
    }

    // Update tournament
    tournament.bracketGenerated = true
    tournament.totalRounds = totalRounds
    tournament.currentRound = 1
    tournament.status = 'in_progress'
    await tournament.save()

    res.status(200).json({
        status: 'success',
        message: 'Bracket generated successfully',
        data: {
            totalTeams: shuffled.length,
            bracketSize,
            totalRounds,
            matches: createdMatches.length
        }
    })
})

// Get bracket (all matches for a tournament)
const getBracket = asyncHandler(async (req, res) => {
    const { id } = req.params

    const matches = await TournamentMatch.find({ tournament: id })
        .populate('teamA', 'name seed')
        .populate('teamB', 'name seed')
        .populate('winner', 'name')
        .sort({ round: 1, matchNumber: 1 })

    const tournament = await Tournament.findById(id)
        .populate('champion', 'name')

    res.status(200).json({
        status: 'success',
        data: {
            tournament: {
                totalRounds: tournament?.totalRounds || 0,
                currentRound: tournament?.currentRound || 0,
                status: tournament?.status,
                champion: tournament?.champion
            },
            matches
        }
    })
})

// Admin: submit match result
const submitMatchResult = asyncHandler(async (req, res) => {
    const { matchId } = req.params
    const { scoreA, scoreB } = req.body

    const match = await TournamentMatch.findById(matchId)
    if (!match) {
        return res.status(404).json({ status: 'fail', message: 'Match not found' })
    }

    if (match.status === 'completed') {
        return res.status(400).json({ status: 'fail', message: 'Match already completed' })
    }

    if (!match.teamA || !match.teamB) {
        return res.status(400).json({ status: 'fail', message: 'Both teams must be set' })
    }

    if (scoreA === scoreB) {
        return res.status(400).json({ status: 'fail', message: 'Draws are not allowed in tournament matches' })
    }

    match.scoreA = scoreA
    match.scoreB = scoreB
    match.winner = scoreA > scoreB ? match.teamA : match.teamB
    match.status = 'completed'
    await match.save()

    // Mark loser as eliminated
    const loserId = scoreA > scoreB ? match.teamB : match.teamA
    await TournamentTeam.findByIdAndUpdate(loserId, { status: 'eliminated' })

    // Advance winner to next match
    if (match.nextMatch) {
        const nextMatch = await TournamentMatch.findById(match.nextMatch)
        if (nextMatch) {
            if (!nextMatch.teamA) {
                nextMatch.teamA = match.winner
            } else {
                nextMatch.teamB = match.winner
            }
            await nextMatch.save()
        }
    } else {
        // This was the final match - set champion
        const tournament = await Tournament.findById(match.tournament)
        if (tournament) {
            tournament.champion = match.winner
            tournament.status = 'completed'
            await tournament.save()
        }
        await TournamentTeam.findByIdAndUpdate(match.winner, { status: 'champion' })
    }

    // Update current round if all matches in this round are done
    const tournament = await Tournament.findById(match.tournament)
    const roundMatches = await TournamentMatch.find({
        tournament: match.tournament,
        round: match.round
    })
    const allDone = roundMatches.every(m => m.status === 'completed')
    if (allDone && tournament && match.round < tournament.totalRounds) {
        tournament.currentRound = match.round + 1
        await tournament.save()
    }

    res.status(200).json({
        status: 'success',
        message: 'Match result submitted',
        data: match
    })
})

// Get my team registration for a tournament
const getMyTeam = asyncHandler(async (req, res) => {
    const { id } = req.params

    const team = await TournamentTeam.findOne({
        tournament: id,
        captain: req.user.id
    })

    res.status(200).json({
        status: 'success',
        data: team
    })
})

module.exports = {
    registerTeam,
    getTournamentTeams,
    updateTeamStatus,
    generateBracket,
    getBracket,
    submitMatchResult,
    getMyTeam
}
