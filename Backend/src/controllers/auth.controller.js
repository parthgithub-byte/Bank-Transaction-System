const userModel = require('../models/user.model');
const tokenBlackListModel = require('../models/blacklist.model');
const jwt = require('jsonwebtoken');
const emailService = require('../services/email.service');

async function userRegiserController(req, res){
    const {email, password, name} = req.body;

    const isExists = await userModel.findOne({
        email : email
    })

    if (isExists){
        return res.status(422).json({
            message: "User already exists with same email",
            status: "failed"
        })
    }

    const user = await userModel.create({
        email, name, password
    })

    const token = jwt.sign({userId: user._id}, process.env.JWT_SECRET, {expiresIn:"3d"});

    res.cookie("token", token);
    res.status(201).json({
        user: {
            id: user._id,
            email: user.email,
            name: user.name
        },
        token
    })

    await emailService.sendRegistrationEmail(user.email, user.name);
}

async function userLoginController(req, res){
    const {email, password} = req.body;

    const user = await userModel.findOne({email}).select("+password")

    if (!user){
        return res.status(404).json({
            message: "Email or password is invalid",
            status: "failed"
        })
    }

    const isValidPassword = await user.comparePassword(password);

    if (!isValidPassword){
        return res.status(401).json({
            message: "Email or password is invalid"
        })
    }

    const token = jwt.sign({userId: user._id}, process.env.JWT_SECRET, {expiresIn:"3d"});

    res.cookie("token", token);
    res.status(200).json({
        message: "User logged in successfully",
        user: {
            id: user._id,
            email: user.email,
            name: user.name
        },
        token
    })
}

async function userLogoutController(req, res){
    const token = req.cookies.token || req.headers.authorization?.split(" ")[1];

    if (!token){
        return res.status(200).json({
            message: "User logged out successfully"
        })
    }

    res.cookie("token", "");

    await tokenBlackListModel.create({
        token: token
    })

    res.status(200).json({
        message: "User logged out successfully"
    })
}

module.exports = {userRegiserController, userLoginController, userLogoutController};