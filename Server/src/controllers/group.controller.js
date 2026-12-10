import groupService from '../services/group.service.js';
import { toGroupDto, toGroupSummaryDto } from '../mappers/group.mapper.js';
import { toMemberDto } from '../mappers/member.mapper.js';
import { NotImplementedError } from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { created, noContent, success } from '../utils/response.js';

const toCountedGroupDto = ({ group, memberCount, documentCount }) => toGroupDto(group, { memberCount, documentCount });

const create = asyncHandler(async (req, res) => {
	const { name, description, image, visibility, departmentId, aiConfiguration } = req.body || {};
	const group = await groupService.createGroup({
		orgId: req.auth.orgId,
		actor: req.user,
		organization: req.organization,
		name,
		description: description || '',
		image,
		visibility,
		departmentId,
		aiConfiguration,
	});
	return created(res, { message: 'Group created successfully', data: { group: toGroupDto(group, { memberCount: 1, documentCount: 0 }) } });
});

const getAIConfig = asyncHandler(async (req, res) => {
	const result = await groupService.getAIConfiguration({ orgId: req.auth.orgId, groupId: req.params.groupId, requesterId: req.user._id });
	return success(res, { message: 'AI Configuration fetched successfully', data: result });
});

const configureAI = asyncHandler(async (req, res) => {
	const { aiConfiguration } = req.body || {};
	const result = await groupService.configureAI({ orgId: req.auth.orgId, groupId: req.params.groupId, actorId: req.user._id, aiConfiguration });
	return success(res, { message: 'AI Configuration updated successfully', data: result });
});

const list = asyncHandler(async (req, res) => {
	const { page, limit } = req.query;
	const groups = await groupService.listMyGroups({ orgId: req.auth.orgId, userId: req.user._id, page, limit });
	return success(res, {
		message: 'Groups fetched successfully',
		data: { groups: groups.map(toCountedGroupDto), pagination: { page, limit } },
	});
});

const browse = asyncHandler(async (req, res) => {
	const { page, limit } = req.query;
	const result = await groupService.listDiscoverableGroups({ orgId: req.auth.orgId, user: req.user, page, limit });
	return success(res, {
		message: 'Browse groups fetched successfully',
		data: {
			groups: result.groups.map(toCountedGroupDto),
			pagination: {
				page: result.page,
				limit: result.limit,
				total: result.total,
				totalPages: result.totalPages,
				hasNextPage: result.hasNextPage,
			},
		},
	});
});

const getById = asyncHandler(async (req, res) => {
	const summary = await groupService.getGroupSummary({ orgId: req.auth.orgId, groupId: req.params.groupId, requesterId: req.user._id });
	return success(res, {
		message: 'Group fetched successfully',
		data: {
			group: toGroupSummaryDto(summary),
			members: summary.members || [],
		},
	});
});

const listMembers = asyncHandler(async (req, res) => {
	const members = await groupService.listMembers({ orgId: req.auth.orgId, groupId: req.params.groupId, requesterId: req.user._id });
	return success(res, { message: 'Members fetched successfully', data: { members } });
});

const join = asyncHandler(async (req, res) => {
	const membership = await groupService.joinGroup({ orgId: req.auth.orgId, groupId: req.params.groupId, user: req.user });
	return created(res, { message: 'Joined group successfully', data: { membership: { id: membership._id.toString(), role: membership.role, joinedAt: membership.joinedAt } } });
});

const leave = asyncHandler(async (req, res) => {
	await groupService.leaveGroup({ orgId: req.auth.orgId, groupId: req.params.groupId, userId: req.user._id });
	return noContent(res);
});

const addMember = asyncHandler(async (req, res) => {
	const membership = await groupService.addMember({
		orgId: req.auth.orgId,
		groupId: req.params.groupId,
		actorId: req.user._id,
		userId: req.body.userId,
		role: req.body.role,
	});
	return created(res, { message: 'Member added successfully', data: { member: toMemberDto(membership) } });
});

const update = asyncHandler(async () => { throw new NotImplementedError('Group update'); });
const remove = asyncHandler(async () => { throw new NotImplementedError('Group deletion'); });

export { addMember, browse, configureAI, create, getAIConfig, getById, join, leave, list, listMembers, remove, update };
