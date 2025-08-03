const RefreshToken = require ('../models/refreshtoken');
const User = require ('../models/User');
const generateTokens = require ('../utils/generateToken');
const logger = require ('../utils/logger');
const {validateRegistration, validateLogin} = require ('../utils/validation');

//user registration
const registerUser = async (req, res) => {
  logger.info ('registration endpoint hit...');
  console.log (' Request body:', req.body); //  Input check

  try {
    // validate the schema
    const {error} = validateRegistration (req.body);
    if (error) {
      logger.warn ('validation error', error.details[0].message);
      console.log (' Validation failed:', error.details[0].message); // 2️⃣ Joi validation error
      return res.status (400).json ({
        success: false,
        message: error.details[0].message,
      });
    }

    const {email, password, username} = req.body;
    console.log (' Passed validation:', {email, password, username}); // 3️⃣ Post validation

    let user = await User.findOne ({$or: [{email}, {username}]});
    if (user) {
      logger.warn ('user already exist');
      console.log ('User already exists in DB'); //  Existing user check
      return res.status (400).json ({
        success: false,
        message: 'user exists',
      });
    }

    user = new User ({username, email, password});
    console.log ('Creating new user:', user); //  Before save

    await user.save ();
    console.log (' User saved:', user); // After save

    const {accessToken, refreshToken} = await generateTokens (user);
    console.log ('Tokens generated'); // Token generation success

    res.status (201).json ({
      success: true,
      message: 'User reg successfully',
      accessToken,
      refreshToken,
    });
  } catch (e) {
    logger.error ('registration error occured', e);
    console.log (' Registration failed with error:', e); //  Error logging
    res.status (500).json ({
      success: false,
      message: 'Internal server error',
    });
  }
};

//user login
const loginUser = async (req, res) => {
  logger.info ('Login endpoint hit..');

  try {
    const {error} = validateLogin (req.body);
    if (error) {
      logger.warn ('validation error', error.details[0].message);
      console.log (' Validation failed:', error.details[0].message); // 2️⃣ Joi validation error
      return res.status (400).json ({
        success: false,
        message: error.details[0].message,
      });
    }

    const {email, password} = req.body;
    const user = await User.findOne ({email});
    if (!user) {
      logger.warn = 'inavalid user';
      return res.status (400).json ({
        success: false,
        message: 'invalid credentials',
      });
      //valid password or not
    }
    const isValidPassword = await user.comparePassword (password);
    if (!isValidPassword) {
      logger.warn = 'inavalid password';
      return res.status (400).json ({
        success: false,
        message: 'invalid password',
      });
      //valid password or not
    }
    const {accessToken, refreshToken} = await generateTokens (user);
    res.json ({
      accessToken,
      refreshToken,
      userId: user._id,
    });
  } catch (e) {
    logger.error ('Login error occured', e);
    console.log ('Login failed with error:', e); //  Error logging
    res.status (500).json ({
      success: false,
      message: 'Internal server error',
    });
  }
};

// refresh token
const refreshTokenUser = async (req, res) => {
  logger.info ('refresh token endpoint hit');

  try {
    const refreshToken = req.body;
    if (!refreshToken) {
      logger.warn ('refresh token missing');
      return res.status (400).json ({
        success: false,
        message: 'Refresh token misssing',
      });
    }
    //
    const storedToken = await RefreshToken.findOne ({token: refreshToken});
    if (!storedToken || storedToken.expiredAt < new Date ()) {
      logger.warn ('invalid or expired token ');
      res.status (401).json ({
        success: false,
        message: 'invalid or expired token s',
      });
    }
    //
    const user = await User.findById (storedToken.user);
    if (!user) {
      logger.warn ('User not found');
      return res.status (401).json ({
        success: false,
        message: `User not found`,
      });
    }
    //
    const {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    } = await generateTokens (user);
    //delete the old token
    await RefreshToken.deleteOne ({_id: storedToken._id});
    res.json ({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (e) {
    logger.error ('refresh token error occured', e);
    console.log ('refresh token failed with error:', e); //  Error logging
    res.status (500).json ({
      success: false,
      message: 'Internal server error',
    });
  }
};

//logouttUser
const logoutUser = async (req, res) => {
  logger.info ('logout error occured');
  try {
    const {refreshToken} = req.body;
    if (!refreshToken) {
      logger.warn ('refresh token missing');
      return res.status (400).json ({
        success: false,
        message: 'Refresh token misssing',
      });
    }
    await RefreshToken.deleteOne ({token: refreshToken});
    logger.info ('Refresh token delete successfully for logout');
    res.json ({
      success: true,
      message: 'logout successsfully',
    });

    //
  } catch (e) {
    logger.error ('error while login out');
    res.status (500).json ({
      success: false,
      message: 'internal server error',
    });
  }
};

module.exports = {registerUser, loginUser, refreshTokenUser, logoutUser};
