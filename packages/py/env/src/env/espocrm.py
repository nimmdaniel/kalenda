"""EspoCRM integration settings (epic #24 / issue #34).

``espocrm_base_url`` + ``espocrm_api_key`` enable the optional CRM sync: bookings create/update
an EspoCRM Contact + Opportunity, cancellations close the Opportunity as lost. With no API key
set the integration is off and bookings work exactly as before. The API key is created in EspoCRM
under Administration → API (header ``Espo-API-Key``).
"""

from env._base import BaseEnv


class Env(BaseEnv):
    espocrm_base_url: str = ""
    espocrm_api_key: str = ""

    @property
    def espocrm_enabled(self) -> bool:
        return bool(self.espocrm_base_url and self.espocrm_api_key)


env = Env()
