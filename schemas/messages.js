const mongoose = require('mongoose');

const contentMessageSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['file', 'text'],
        required: true
    },
    content: {
        type: String,
        required: true
    }
}, { _id: false });

const messageSchema = new mongoose.Schema({
    from: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true
    },
    to: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true
    },
    contentMessage: {
        type: contentMessageSchema,
        required: true
    }
}, { timestamps: true });

module.exports = mongoose.model('message', messageSchema);
