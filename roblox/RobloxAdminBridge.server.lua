local HttpService = game:GetService("HttpService")
local MessagingService = game:GetService("MessagingService")
local Players = game:GetService("Players")

local Config = require(script.Parent:WaitForChild("AdminConfig"))

local MAX_MESSAGE_BYTES = 1024
local MAX_REASON_BYTES = 400
local REPLAY_CLEANUP_INTERVAL = 60
local UINT32 = 4294967296

local ALLOWED_ACTIONS = {
	kick = true,
	["ban-notification"] = true,
	["unban-notification"] = true,
}

local SHA256_CONSTANTS = {
	0x428a2f98,
	0x71374491,
	0xb5c0fbcf,
	0xe9b5dba5,
	0x3956c25b,
	0x59f111f1,
	0x923f82a4,
	0xab1c5ed5,
	0xd807aa98,
	0x12835b01,
	0x243185be,
	0x550c7dc3,
	0x72be5d74,
	0x80deb1fe,
	0x9bdc06a7,
	0xc19bf174,
	0xe49b69c1,
	0xefbe4786,
	0x0fc19dc6,
	0x240ca1cc,
	0x2de92c6f,
	0x4a7484aa,
	0x5cb0a9dc,
	0x76f988da,
	0x983e5152,
	0xa831c66d,
	0xb00327c8,
	0xbf597fc7,
	0xc6e00bf3,
	0xd5a79147,
	0x06ca6351,
	0x14292967,
	0x27b70a85,
	0x2e1b2138,
	0x4d2c6dfc,
	0x53380d13,
	0x650a7354,
	0x766a0abb,
	0x81c2c92e,
	0x92722c85,
	0xa2bfe8a1,
	0xa81a664b,
	0xc24b8b70,
	0xc76c51a3,
	0xd192e819,
	0xd6990624,
	0xf40e3585,
	0x106aa070,
	0x19a4c116,
	0x1e376c08,
	0x2748774c,
	0x34b0bcb5,
	0x391c0cb3,
	0x4ed8aa4a,
	0x5b9cca4f,
	0x682e6ff3,
	0x748f82ee,
	0x78a5636f,
	0x84c87814,
	0x8cc70208,
	0x90befffa,
	0xa4506ceb,
	0xbef9a3f7,
	0xc67178f2,
}

local processedRequests = {}
local recentBans = {}

local function debugLog(...)
	if Config.EnableDebugLogs then
		print("[DiscordAdminBridge]", ...)
	end
end

local function warning(...)
	warn("[DiscordAdminBridge]", ...)
end

local function add32(...)
	local total = 0
	for index = 1, select("#", ...) do
		total += select(index, ...)
	end
	return total % UINT32
end

local function wordToBytes(word)
	return string.char(
		bit32.extract(word, 24, 8),
		bit32.extract(word, 16, 8),
		bit32.extract(word, 8, 8),
		bit32.extract(word, 0, 8)
	)
end

local function sha256(message, rawOutput)
	local bytes = table.create(#message + 72)
	for index = 1, #message do
		bytes[index] = string.byte(message, index)
	end

	local bitLength = #message * 8
	table.insert(bytes, 0x80)
	while (#bytes % 64) ~= 56 do
		table.insert(bytes, 0)
	end

	local high = math.floor(bitLength / UINT32)
	local low = bitLength % UINT32
	for shift = 24, 0, -8 do
		table.insert(bytes, bit32.extract(high, shift, 8))
	end
	for shift = 24, 0, -8 do
		table.insert(bytes, bit32.extract(low, shift, 8))
	end

	local h0 = 0x6a09e667
	local h1 = 0xbb67ae85
	local h2 = 0x3c6ef372
	local h3 = 0xa54ff53a
	local h4 = 0x510e527f
	local h5 = 0x9b05688c
	local h6 = 0x1f83d9ab
	local h7 = 0x5be0cd19

	for chunkStart = 1, #bytes, 64 do
		local words = table.create(64)
		for wordIndex = 0, 15 do
			local offset = chunkStart + wordIndex * 4
			words[wordIndex + 1] = add32(
				bit32.lshift(bytes[offset], 24),
				bit32.lshift(bytes[offset + 1], 16),
				bit32.lshift(bytes[offset + 2], 8),
				bytes[offset + 3]
			)
		end
		for wordIndex = 17, 64 do
			local previous15 = words[wordIndex - 15]
			local previous2 = words[wordIndex - 2]
			local sigma0 = bit32.bxor(
				bit32.rrotate(previous15, 7),
				bit32.rrotate(previous15, 18),
				bit32.rshift(previous15, 3)
			)
			local sigma1 = bit32.bxor(
				bit32.rrotate(previous2, 17),
				bit32.rrotate(previous2, 19),
				bit32.rshift(previous2, 10)
			)
			words[wordIndex] =
				add32(words[wordIndex - 16], sigma0, words[wordIndex - 7], sigma1)
		end

		local a, b, c, d = h0, h1, h2, h3
		local e, f, g, h = h4, h5, h6, h7
		for round = 1, 64 do
			local sum1 = bit32.bxor(
				bit32.rrotate(e, 6),
				bit32.rrotate(e, 11),
				bit32.rrotate(e, 25)
			)
			local choose = bit32.bxor(bit32.band(e, f), bit32.band(bit32.bnot(e), g))
			local temp1 = add32(h, sum1, choose, SHA256_CONSTANTS[round], words[round])
			local sum0 = bit32.bxor(
				bit32.rrotate(a, 2),
				bit32.rrotate(a, 13),
				bit32.rrotate(a, 22)
			)
			local majority = bit32.bxor(
				bit32.band(a, b),
				bit32.band(a, c),
				bit32.band(b, c)
			)
			local temp2 = add32(sum0, majority)
			h, g, f, e, d, c, b, a =
				g, f, e, add32(d, temp1), c, b, a, add32(temp1, temp2)
		end

		h0 = add32(h0, a)
		h1 = add32(h1, b)
		h2 = add32(h2, c)
		h3 = add32(h3, d)
		h4 = add32(h4, e)
		h5 = add32(h5, f)
		h6 = add32(h6, g)
		h7 = add32(h7, h)
	end

	local raw = table.concat({
		wordToBytes(h0),
		wordToBytes(h1),
		wordToBytes(h2),
		wordToBytes(h3),
		wordToBytes(h4),
		wordToBytes(h5),
		wordToBytes(h6),
		wordToBytes(h7),
	})
	if rawOutput then
		return raw
	end
	return (string.gsub(raw, ".", function(character)
		return string.format("%02x", string.byte(character))
	end))
end

local function hmacSha256(key, message)
	if #key > 64 then
		key = sha256(key, true)
	end
	key ..= string.rep("\0", 64 - #key)

	local innerPad = table.create(64)
	local outerPad = table.create(64)
	for index = 1, 64 do
		local byte = string.byte(key, index)
		innerPad[index] = string.char(bit32.bxor(byte, 0x36))
		outerPad[index] = string.char(bit32.bxor(byte, 0x5c))
	end

	local innerHash = sha256(table.concat(innerPad) .. message, true)
	return sha256(table.concat(outerPad) .. innerHash, false)
end

local function constantTimeEquals(left, right)
	if type(left) ~= "string" or type(right) ~= "string" or #left ~= #right then
		return false
	end
	local difference = 0
	for index = 1, #left do
		difference = bit32.bor(
			difference,
			bit32.bxor(string.byte(left, index), string.byte(right, index))
		)
	end
	return difference == 0
end

local function lengthPrefixed(value)
	local text = tostring(value or "")
	return tostring(#text) .. ":" .. text
end

local function canonicalPayload(payload)
	local moderator = payload.moderator or {}
	return table.concat({
		lengthPrefixed(payload.version),
		lengthPrefixed(payload.requestId),
		lengthPrefixed(payload.timestamp),
		lengthPrefixed(payload.expiresAt),
		lengthPrefixed(payload.action),
		lengthPrefixed(payload.targetUserId),
		lengthPrefixed(payload.reason),
		lengthPrefixed(moderator.discordId),
		lengthPrefixed(moderator.displayName),
		lengthPrefixed(payload.caseNumber),
		lengthPrefixed(payload.nonce),
	}, "|")
end

local function isInteger(value)
	return type(value) == "number" and value > 0 and value % 1 == 0
end

local function validatePayload(payload)
	if type(payload) ~= "table" then
		return false, "payload is not an object"
	end
	if payload.version ~= 1 then
		return false, "unsupported version"
	end
	if type(payload.requestId) ~= "string" or #payload.requestId < 16 or #payload.requestId > 64 then
		return false, "invalid requestId"
	end
	if type(payload.nonce) ~= "string" or #payload.nonce < 12 or #payload.nonce > 80 then
		return false, "invalid nonce"
	end
	if not ALLOWED_ACTIONS[payload.action] then
		return false, "invalid action"
	end
	if not isInteger(payload.targetUserId) then
		return false, "invalid targetUserId"
	end
	if type(payload.reason) ~= "string" or #payload.reason == 0 or #payload.reason > MAX_REASON_BYTES then
		return false, "invalid reason"
	end
	if type(payload.moderator) ~= "table" then
		return false, "invalid moderator"
	end
	if type(payload.moderator.discordId) ~= "string" or #payload.moderator.discordId > 32 then
		return false, "invalid moderator id"
	end
	if type(payload.moderator.displayName) ~= "string" or #payload.moderator.displayName > 240 then
		return false, "invalid moderator name"
	end
	if type(payload.timestamp) ~= "number" or type(payload.expiresAt) ~= "number" then
		return false, "invalid timestamps"
	end

	local now = os.time()
	if payload.timestamp > now + 5 then
		return false, "message timestamp is in the future"
	end
	if payload.expiresAt < now then
		return false, "message expired"
	end
	if payload.expiresAt - payload.timestamp > Config.MaximumMessageAge then
		return false, "message lifetime too long"
	end
	if now - payload.timestamp > Config.MaximumMessageAge then
		return false, "message too old"
	end
	if processedRequests[payload.requestId] then
		return false, "replayed request"
	end
	if type(payload.signature) ~= "string" or not string.match(payload.signature, "^[0-9a-f]+$") then
		return false, "invalid signature format"
	end

	local expectedSignature = hmacSha256(Config.CommandSecret, canonicalPayload(payload))
	if not constantTimeEquals(expectedSignature, payload.signature) then
		return false, "signature mismatch"
	end
	return true
end

local function kickPlayer(userId, reason, template)
	local player = Players:GetPlayerByUserId(userId)
	if not player then
		debugLog("Target is not in this server", userId)
		return false
	end
	local success, errorMessage = pcall(function()
		player:Kick(string.format(template, reason))
	end)
	if not success then
		warning("Kick failed for", userId, errorMessage)
		return false
	end
	debugLog("Player kicked", userId)
	return true
end

local function processPayload(payload)
	processedRequests[payload.requestId] = payload.expiresAt + REPLAY_CLEANUP_INTERVAL

	if payload.action == "kick" then
		kickPlayer(payload.targetUserId, payload.reason, Config.KickMessages.Kick)
	elseif payload.action == "ban-notification" then
		recentBans[payload.targetUserId] = {
			reason = payload.reason,
			expiresAt = payload.expiresAt + REPLAY_CLEANUP_INTERVAL,
		}
		kickPlayer(payload.targetUserId, payload.reason, Config.KickMessages.Banned)
	elseif payload.action == "unban-notification" then
		recentBans[payload.targetUserId] = nil
	end
end

local function onMessage(message)
	local encoded = message.Data
	if type(encoded) ~= "string" or #encoded > MAX_MESSAGE_BYTES then
		warning("Rejected message with invalid type or size")
		return
	end

	local decodeSuccess, payload = pcall(function()
		return HttpService:JSONDecode(encoded)
	end)
	if not decodeSuccess then
		warning("Rejected malformed JSON")
		return
	end

	local valid, reason = validatePayload(payload)
	if not valid then
		warning("Rejected admin message:", reason)
		return
	end

	local processSuccess, processError = pcall(processPayload, payload)
	if not processSuccess then
		warning("Failed to process request", payload.requestId, processError)
	end
end

local function subscribe()
	for attempt = 1, 5 do
		local success, connectionOrError = pcall(function()
			return MessagingService:SubscribeAsync(Config.MessagingTopic, onMessage)
		end)
		if success then
			debugLog("Subscribed to topic", Config.MessagingTopic)
			return connectionOrError
		end
		warning("Subscription attempt failed", attempt, connectionOrError)
		task.wait(math.min(2 ^ (attempt - 1), 16))
	end
	error("Unable to subscribe to Roblox admin topic")
end

Players.PlayerAdded:Connect(function(player)
	-- Roblox User Restrictions normally reject the join before PlayerAdded.
	-- This short-lived cache only closes the race after a live ban notification.
	local recentBan = recentBans[player.UserId]
	if recentBan and recentBan.expiresAt >= os.time() then
		kickPlayer(player.UserId, recentBan.reason, Config.KickMessages.Banned)
	end
end)

task.spawn(function()
	while true do
		task.wait(REPLAY_CLEANUP_INTERVAL)
		local now = os.time()
		for requestId, expiresAt in processedRequests do
			if expiresAt < now then
				processedRequests[requestId] = nil
			end
		end
		for userId, ban in recentBans do
			if ban.expiresAt < now then
				recentBans[userId] = nil
			end
		end
	end
end)

if type(Config.CommandSecret) ~= "string" or #Config.CommandSecret < 32 then
	error("AdminConfig.CommandSecret must contain at least 32 characters")
end
if Config.CommandSecret == "CHANGE_ME_WITH_AT_LEAST_32_RANDOM_CHARACTERS" then
	error("AdminConfig.CommandSecret must be replaced before publishing")
end
if type(Config.MessagingTopic) ~= "string" or #Config.MessagingTopic == 0 or #Config.MessagingTopic > 80 then
	error("AdminConfig.MessagingTopic is invalid")
end

subscribe()
