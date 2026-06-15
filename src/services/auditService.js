import { moderationResultComponents } from '../components/moderationComponents.js';
import { noticeComponents } from '../components/systemComponents.js';
import { createRequestId, redactSecrets } from '../utils/security.js';

export class AuditService {
  constructor({ client, config, commandLogsRepository, logger }) {
    this.client = client;
    this.config = config;
    this.commandLogs = commandLogsRepository;
    this.logger = logger;
  }

  async logAction(result) {
    try {
      const channel = await this.getTextChannel(this.config.discord.logChannelId);
      await channel.send(
        moderationResultComponents(result, {
          title: `Audit ${result.case.action_type}`,
          tone: result.warning ? 'warning' : 'success',
        }),
      );
    } catch (error) {
      this.logger.error({ error }, 'Unable to send the Discord audit log');
    }
  }

  async logDenied(interaction) {
    const requestId = createRequestId();
    await this.commandLogs.upsert({
      requestId,
      commandName: interaction.commandName ?? 'component',
      executorDiscordId: interaction.user.id,
      payload: {
        denied: true,
        guildId: interaction.guildId,
        customId: interaction.customId,
      },
      result: {},
      success: false,
      errorCode: 'PERMISSION_DENIED',
    });
    try {
      const channel = await this.getTextChannel(this.config.discord.errorChannelId);
      await channel.send(
        noticeComponents(
          `Command: ${interaction.commandName ?? interaction.customId}\nUser: <@${
            interaction.user.id
          }> (\`${interaction.user.id}\`)\nGuild: \`${interaction.guildId ?? 'DM'}\`\nRequest ID: \`${requestId}\``,
          {
            title: 'Denied attempt',
            tone: 'warning',
            ephemeral: false,
          },
        ),
      );
    } catch (error) {
      this.logger.error({ error, requestId }, 'Unable to log a denied attempt');
    }
  }

  async logError(interaction, error) {
    const requestId = createRequestId();
    this.logger.error(
      {
        error: {
          name: error.name,
          message: error.message,
          code: error.code,
          stack: error.stack,
          details: redactSecrets(error.details),
        },
        requestId,
        commandName: interaction.commandName,
        userId: interaction.user?.id,
      },
      'Interaction error',
    );
    try {
      const channel = await this.getTextChannel(this.config.discord.errorChannelId);
      await channel.send(
        noticeComponents(
          `Command: ${interaction.commandName ?? interaction.customId ?? 'unknown'}\nUser: \`${
            interaction.user?.id ?? 'unknown'
          }\`\nCode: \`${error.code ?? 'UNEXPECTED'}\`\nMessage: ${String(error.message).slice(
            0,
            1000,
          )}\nRequest ID: \`${requestId}\``,
          { title: 'Technical error', tone: 'error', ephemeral: false },
        ),
      );
    } catch (logError) {
      this.logger.error({ error: logError, requestId }, 'Unable to send the Discord error log');
    }
    return requestId;
  }

  async getTextChannel(channelId) {
    const channel = await this.client.channels.fetch(channelId);
    if (!channel?.isTextBased() || typeof channel.send !== 'function') {
      throw new Error(`Discord channel is not text-based: ${channelId}`);
    }
    return channel;
  }
}
