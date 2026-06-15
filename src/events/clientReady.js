import { Events } from 'discord.js';

export function registerClientReady(client, context) {
  client.once(Events.ClientReady, (readyClient) => {
    context.logger.info(
      { botUser: readyClient.user.tag, guildId: context.config.discord.guildId },
      'Discord bot connected',
    );
    context.scheduler.start();
  });
}
