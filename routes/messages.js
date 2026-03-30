var express = require('express');
var router = express.Router();
let messageModel = require('../schemas/messages');
let { checkLogin } = require('../utils/authHandler');
let { uploadFile } = require('../utils/uploadHandler');
let mongoose = require('mongoose');

// GET / - Lấy tin nhắn cuối cùng của mỗi cuộc trò chuyện
router.get('/', checkLogin, async function (req, res, next) {
    try {
        let currentUserId = new mongoose.Types.ObjectId(req.userId);

        let lastMessages = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentUserId },
                        { to: currentUserId }
                    ]
                }
            },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: {
                        $cond: [
                            { $lt: ['$from', '$to'] },
                            { u1: '$from', u2: '$to' },
                            { u1: '$to', u2: '$from' }
                        ]
                    },
                    lastMessage: { $first: '$$ROOT' }
                }
            },
            { $replaceRoot: { newRoot: '$lastMessage' } },
            { $sort: { createdAt: -1 } },
            {
                $lookup: {
                    from: 'users',
                    localField: 'from',
                    foreignField: '_id',
                    as: 'from'
                }
            },
            { $unwind: '$from' },
            {
                $lookup: {
                    from: 'users',
                    localField: 'to',
                    foreignField: '_id',
                    as: 'to'
                }
            },
            { $unwind: '$to' },
            {
                $project: {
                    'from.password': 0,
                    'from.forgotPasswordToken': 0,
                    'from.forgotPasswordTokenExp': 0,
                    'to.password': 0,
                    'to.forgotPasswordToken': 0,
                    'to.forgotPasswordTokenExp': 0
                }
            }
        ]);

        res.send(lastMessages);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

// GET /:userID - Lấy toàn bộ tin nhắn giữa user hiện tại và userID
router.get('/:userID', checkLogin, async function (req, res, next) {
    try {
        let currentUserId = new mongoose.Types.ObjectId(req.userId);
        let targetUserId = new mongoose.Types.ObjectId(req.params.userID);

        let messages = await messageModel.find({
            $or: [
                { from: currentUserId, to: targetUserId },
                { from: targetUserId, to: currentUserId }
            ]
        })
            .populate('from', '-password -forgotPasswordToken -forgotPasswordTokenExp')
            .populate('to', '-password -forgotPasswordToken -forgotPasswordTokenExp')
            .sort({ createdAt: 1 });

        res.send(messages);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

// POST / - Gửi tin nhắn (text hoặc file)
router.post('/', checkLogin, uploadFile.single('file'), async function (req, res, next) {
    try {
        let currentUserId = req.userId;
        let { to, content } = req.body;

        let type, messageContent;

        if (req.file) {
            type = 'file';
            messageContent = `${req.protocol}://${req.get('host')}/upload/${req.file.filename}`;
        } else {
            type = 'text';
            messageContent = content;
        }

        let newMessage = new messageModel({
            from: currentUserId,
            to: to,
            contentMessage: {
                type: type,
                content: messageContent
            }
        });

        await newMessage.save();
        await newMessage.populate('from', '-password -forgotPasswordToken -forgotPasswordTokenExp');
        await newMessage.populate('to', '-password -forgotPasswordToken -forgotPasswordTokenExp');

        res.send(newMessage);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

module.exports = router;
