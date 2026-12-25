const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        type: 'OAuth2',
        user: process.env.EMAIL_USER,
        clientId: process.env.CLIENT_ID,
        clientSecret: process.env.CLIENT_SECRET,
        refreshToken: process.env.REFRESH_TOKEN
    }
});

transporter.verify((error, success)=>{
    if(error){
        console.error("Error connecting to the email server: ", error);
    }
    else{
        console.log("Email server is ready to send messages");
    }
});

const sendEmail = async (to, subject, text, html) =>{
    try{
        const info = await transporter.sendMail({
            from: `"Backend Ledger" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            text,
            html
        });

        console.log("Message sent: %s", info.messageId);
        console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
    }
    catch(error){
        console.error('Error sending email:', error);
    }
}

async function sendRegistrationEmail(userEmail, name){
    const subject = 'Welcome to Backend Ledger!';
    const text = `Hello ${name}, \n \n Thank you for registering at Backend Ledger.
    We're excited to have you on board! \n \n Best regards, \n The Backend Ledger Team`;
    const html = `<p>Hello ${name},</p>
<p>Thank you for registering at Backend Ledger. We're excited to have you on board!</p>
<p>Best regards,<br>The Backend Ledger Team</p>`;
    
    await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionEmail(userEmail, name, amount, toAccount){
    const subject = 'Transaction Successful!';
    const text = `Hello ${name}, \n\n Your transaction of Rs. ${amount} to account ${toAccount} has successfully completed from your account: ${userEmail}. \n \n Best regards, \n The Backend Ledger Team`;
    const html = `Hello ${name}, \n\n Your transaction of Rs. ${amount} to account ${toAccount} has successfully completed from your account: ${userEmail}. \n \n Best regards, \n The Backend Ledger Team`;

    await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionFailureEmail(userEmail, name, amount, toAccount){
    const subject = 'Transaction Failed';
    const text = `Hello ${name}, \n\n We regret to inform you that your transaction of Rs. ${amount} to account ${toAccount} has failed. No money is deducted from your account \n \n Best regards, \n The Backend Ledger Team`;
    const html = `Hello ${name}, \n\n We regret to inform you that your transaction of Rs. ${amount} to account ${toAccount} has failed. No money is deducted from your account  \n \n Best regards, \n The Backend Ledger Team`;

    await sendEmail(userEmail, subject, text, html);
}

module.exports = {sendRegistrationEmail, sendTransactionEmail, sendTransactionFailureEmail};