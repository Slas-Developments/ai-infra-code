from pydantic import BaseModel, ConfigDict, Field


class ProductWriteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=120)


class ProductStoreRequest(ProductWriteRequest):
    pass


class ProductUpdateRequest(ProductWriteRequest):
    pass


class ProductResource(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
