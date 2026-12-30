import type { RequestHandler } from 'express';
import { getAuthUser } from '../../middleware/auth.js';
import { connectionsService } from './connections.service.js';

export const connectionsController = {
  listFriends: (async (req, res) => {
    res.json(await connectionsService.listFriends(getAuthUser(req).id));
  }) satisfies RequestHandler,

  listRequests: (async (req, res) => {
    res.json(await connectionsService.listRequests(getAuthUser(req).id));
  }) satisfies RequestHandler,

  sendRequest: (async (req, res) => {
    res.status(201).json(await connectionsService.sendRequest(getAuthUser(req).id, req.body.username));
  }) satisfies RequestHandler,

  acceptRequest: (async (req, res) => {
    res.json(await connectionsService.acceptRequest(getAuthUser(req).id, res.locals.params.id));
  }) satisfies RequestHandler,

  declineRequest: (async (req, res) => {
    await connectionsService.declineRequest(getAuthUser(req).id, res.locals.params.id);
    res.status(204).end();
  }) satisfies RequestHandler,

  cancelRequest: (async (req, res) => {
    await connectionsService.cancelRequest(getAuthUser(req).id, res.locals.params.id);
    res.status(204).end();
  }) satisfies RequestHandler,

  removeFriend: (async (req, res) => {
    await connectionsService.removeFriend(getAuthUser(req).id, res.locals.params.username);
    res.status(204).end();
  }) satisfies RequestHandler,
};
