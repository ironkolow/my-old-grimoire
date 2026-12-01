const mongoose = require('mongoose');
const uniqueValidatorModule = require('mongoose-unique-validator');
const uniqueValidator = uniqueValidatorModule.default || uniqueValidatorModule;

const userSchema = mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
});

userSchema.plugin(uniqueValidator);

module.exports = mongoose.model('User', userSchema);
