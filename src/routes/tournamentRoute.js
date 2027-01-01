const router = require('express').Router()

const {
    createTournament,
    getAllTournaments,
    getTournamentById,
    updateTournamentById,
    deleteTournamentById
} = require('../controllers/tournamentController')

const {
    createTournamentRequest,
    getMyTournamentRequests,
    getTournamentRequests,
    updateTournamentRequestStatus
} = require('../controllers/tournamentRequestController')

const {
    registerTeam,
    getTournamentTeams,
    updateTeamStatus,
    generateBracket,
    getBracket,
    submitMatchResult,
    getMyTeam
} = require('../controllers/tournamentBracketController')

const {
    createTournamentValidator,
    updateTournamentValidator,
    tournamentIdValidator,
    tournamentRequestStatusValidator,
    tournamentRequestIdValidator
} = require('../validators/tournamentValidator')

const { verifyToken, allowedTo } = require('../middlewares/verifyToken')
const { upload } = require('../middlewares/upload')
const { tournamentUpload } = require('../middlewares/tournamentUpload')

// ==================== Tournaments ====================

// Get all tournaments
router.route('/')
    .get(getAllTournaments)
   .post(
    verifyToken,
    allowedTo('admin'),
    tournamentUpload.single('tournamentImage'),
    (req, res, next) => {
      
        next()
    },
    createTournamentValidator,
    createTournament
)


// ==================== Tournament Requests ====================

// User gets his own tournament requests
router.get(
    '/my-requests',
    verifyToken,
    allowedTo('user'),
    getMyTournamentRequests
)

// Admin gets requests for a specific tournament
router.get(
    '/:id/requests',
    verifyToken,
    allowedTo('admin'),
    tournamentIdValidator,
    getTournamentRequests
)

// User submits tournament request + InstaPay receipt
router.post(
    '/:id/requests',
    verifyToken,
    allowedTo('user'),
    tournamentIdValidator,
    upload.single('instaPayReceipt'),
    createTournamentRequest
)

// Admin accepts / rejects a tournament request
router.put(
    '/requests/:requestId/status',
    verifyToken,
    allowedTo('admin'),
    tournamentRequestIdValidator,
    tournamentRequestStatusValidator,
    updateTournamentRequestStatus
)


// ==================== Tournament Bracket ====================

// User: register team for tournament
router.post(
    '/:id/teams',
    verifyToken,
    allowedTo('user'),
    tournamentIdValidator,
    upload.single('paymentReceipt'),
    registerTeam
)

// User: get my team for a tournament
router.get(
    '/:id/my-team',
    verifyToken,
    allowedTo('user'),
    tournamentIdValidator,
    getMyTeam
)

// Get all teams for a tournament
router.get(
    '/:id/teams',
    verifyToken,
    tournamentIdValidator,
    getTournamentTeams
)

// Admin: approve/reject team
router.put(
    '/teams/:teamId/status',
    verifyToken,
    allowedTo('admin'),
    updateTeamStatus
)

// Admin: generate bracket
router.post(
    '/:id/generate-bracket',
    verifyToken,
    allowedTo('admin'),
    tournamentIdValidator,
    generateBracket
)

// Get bracket (matches) for a tournament
router.get(
    '/:id/bracket',
    verifyToken,
    tournamentIdValidator,
    getBracket
)

// Admin: submit match result
router.put(
    '/matches/:matchId/result',
    verifyToken,
    allowedTo('admin'),
    submitMatchResult
)

// ==================== Tournament By ID ====================

// Get / Update / Delete tournament
router.route('/:id')
    .get(
        verifyToken,
        tournamentIdValidator,
        getTournamentById
    )
    .put(
        verifyToken,
        allowedTo('admin'),
        tournamentIdValidator,
        tournamentUpload.single('tournamentImage'),
        updateTournamentValidator,
        updateTournamentById
    )
    .delete(
        verifyToken,
        allowedTo('admin'),
        tournamentIdValidator,
        deleteTournamentById
    )


module.exports = router