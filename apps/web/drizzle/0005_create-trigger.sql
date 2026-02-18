-- Custom SQL migration file, put your code below! --
CREATE OR REPLACE FUNCTION notify_flow_trigger_change()
RETURNS trigger AS $$
DECLARE
	payload json;
BEGIN
	payload = json_build_object(
		'operation', TG_OP,
		'id', COALESCE(NEW.id, OLD.id),
		'flowId', COALESCE(NEW.flow_id, OLD.flow_id),
		'type', COALESCE(NEW.type, OLD.type),
		'name', COALESCE(NEW.name, OLD.name),
		'enabled', COALESCE(NEW.enabled, OLD.enabled),
		'cronExpression', COALESCE(NEW.cron_expression, OLD.cron_expression),
		'eventName', COALESCE(NEW.event_name, OLD.event_name),
		'httpKeyHash', COALESCE(NEW.http_key_hash, OLD.http_key_hash),
		'payloadSchema', COALESCE(NEW.payload_schema, OLD.payload_schema),
		'payload', COALESCE(NEW.payload, OLD.payload),
		'eventFilter', COALESCE(NEW.event_filter, OLD.event_filter)
	);

	PERFORM pg_notify('flow_trigger_changes', payload::text);
	RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS flow_triggers_changes_notify ON "flow_triggers";--> statement-breakpoint
CREATE TRIGGER flow_triggers_changes_notify
AFTER INSERT OR UPDATE OR DELETE ON "flow_triggers"
FOR EACH ROW
EXECUTE FUNCTION notify_flow_trigger_change();
--> statement-breakpoint
