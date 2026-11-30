import express from "express";
import { body, validationResult } from "express-validator";
import { User } from "../models/user.js";
import { PasswordEncription } from "../services/passwordHash.js";
import { constantsRoutes, constants } from "../consants/general.js";
import { AccountDeletedPublisher } from "../events/publishers/account-deleted-publisher.js";
import {
  Subjects,
  currentUser,
  userAuthorization,
  noImpersonation,
} from "@robstipic/middlewares";
import { natsWrapperClient } from "../nats-wrapper.js";

const DeleteRouter = express.Router();

DeleteRouter.delete(
  "/users/delete",
  [
    body(constantsRoutes.password)
      .trim()
      .notEmpty()
      .withMessage(constantsRoutes.passwordMessage),
    body(constantsRoutes.confirmPassword)
      .trim()
      .notEmpty()
      .withMessage(constantsRoutes.confirmPasswordMessage)
      .custom((value, { req }) => {
        if (value !== req.body[constantsRoutes.password]) {
          throw new Error("Passwords doesnt match");
        }
        return true;
      }),
    body(constantsRoutes.email)
      .isEmail()
      .withMessage(constantsRoutes.emailMessage),
  ],
  currentUser,
  userAuthorization,
  noImpersonation,
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).send(errors.array());
      }
      const { email, password } = req.body;

      const existingUser = await User.findOne({ email });
      if (!existingUser) {
        return res
          .status(404)
          .send("Provided information doesn't match any record");
      }
      if (email !== req.currentUser.email) {
        return res.status(401).send("Unauthorized");
      }

      const passwordsMatch = PasswordEncription.comparePassword(
        password,
        existingUser.password,
      );

      if (!passwordsMatch) {
        return res
          .status(404)
          .send("Provided information doesn't match any record");
      }

      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
      });

      const tempId = existingUser.id;

      await existingUser.deleteOne();

      new AccountDeletedPublisher(
        natsWrapperClient.jsClient,
        Subjects.AccountDeleted,
      ).publish({
        id: tempId,
      });

      res.status(200).send("Account deleted");
    } catch (error) {
      res.status(500).send("Unexpected error while deleting account");
    }
  },
);

export { DeleteRouter };
