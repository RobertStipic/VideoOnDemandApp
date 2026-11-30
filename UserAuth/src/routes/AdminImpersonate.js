import express from "express";
import jwt from "jsonwebtoken";
import {
  currentUser,
  adminAuthorization,
  noImpersonation,
  Subjects,
} from "@robstipic/middlewares";
import { User } from "../models/user.js";
import { natsWrapperClient } from "../nats-wrapper.js";
import { AdminActionPublisher } from "../events/publishers/admin-action-publisher.js";

const AdminImpersonateRouter = express.Router();

AdminImpersonateRouter.post(
  "/users/admin/impersonate/exit",
  currentUser,
  async (req, res) => {
    const impersonationToken = req.cookies?.impersonationToken;
    let adminEmail = null;
    let targetId = null;
    let targetEmail = null;

    if (impersonationToken) {
      try {
        const decoded = jwt.verify(
          impersonationToken,
          process.env.JWT_PRIVATE_KEY,
          { ignoreExpiration: true },
        );
        adminEmail = decoded.impersonatedBy;
        targetId = decoded.id;
        targetEmail = decoded.email;
      } catch (e) {
        console.error(e);
      }
    }

    res.clearCookie("impersonationToken", {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
    });

    if (adminEmail && targetEmail) {
      await new AdminActionPublisher(
        natsWrapperClient.jsClient,
        Subjects.AdminActionLogged,
      ).publish({
        adminEmail,
        action: "user:impersonation-exit",
        service: "userauth",
        targetId,
        targetEmail,
        details: { reason: "Admin exited impersonation" },
        timestamp: new Date().toISOString(),
      });
    }
    res.status(200).send("Exited impersonation");
  },
);

AdminImpersonateRouter.post(
  "/users/admin/impersonate/:id",
  currentUser,
  adminAuthorization,
  noImpersonation,
  async (req, res) => {
    try {
      const { id } = req.params;

      const targetUser = await User.findById(id);
      if (!targetUser) {
        return res.status(404).send("Target user not found");
      }

      if (targetUser.id === req.currentUser.id) {
        return res.status(400).send("Cannot impersonate yourself");
      }

      const impersonationToken = jwt.sign(
        {
          id: targetUser.id,
          email: targetUser.email,
          role: targetUser.role,
          isActive: targetUser.isActive,
          firstName: targetUser.firstName,
          isImpersonation: true,
          impersonatedBy: req.currentUser.email,
        },
        process.env.JWT_PRIVATE_KEY,
        { expiresIn: "1h" },
      );

      res.cookie("impersonationToken", impersonationToken, {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        maxAge: 60 * 60 * 1000,
      });

      await new AdminActionPublisher(
        natsWrapperClient.jsClient,
        Subjects.AdminActionLogged,
      ).publish({
        adminEmail: req.currentUser.email,
        action: "user:impersonate",
        service: "userauth",
        targetId: targetUser.id,
        targetEmail: targetUser.email,
        details: { reason: "Admin impersonation" },
        timestamp: new Date().toISOString(),
      });

      res.status(200).send({ impersonationToken, targetUser });
    } catch (error) {
      console.error(error);
      res.status(500).send("Error creating impersonation token");
    }
  },
);

export { AdminImpersonateRouter };
