from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "page_size"  # e.g. ?page_size=100 for dropdowns
    max_page_size = 100